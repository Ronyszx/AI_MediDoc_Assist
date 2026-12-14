package com.mediassist.platform;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mediassist.platform.documentembedding.application.EmbeddingClient;
import com.mediassist.platform.documentembedding.application.EmbeddingResult;
import com.mediassist.platform.documentqa.application.LlmClient;
import com.mediassist.platform.documentqa.application.LlmCompletionResponse;
import java.io.ByteArrayOutputStream;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:postgresql://127.0.0.1:${PIPELINE_DB_PORT}/mediassist_pipeline_test",
    "spring.datasource.username=postgres",
    "spring.datasource.password=${POSTGRES_PASSWORD}",
    "mediassist.bootstrap.username=pipeline",
    "mediassist.bootstrap.password=synthetic-test-only",
    "mediassist.bootstrap.role=EDITOR",
    "mediassist.qa.facets.enabled=false",
    "mediassist.qa.evidence.enabled=false",
    "mediassist.qa.retrieval.diversity-enabled=false"
})
@AutoConfigureMockMvc
class WorkspacePipelineIT {

    @TempDir static Path storage;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcClient jdbc;
    @MockitoBean EmbeddingClient embeddingClient;
    @MockitoBean LlmClient llmClient;

    private final MockHttpSession session = new MockHttpSession();
    private String token;

    @DynamicPropertySource
    static void storageRoot(DynamicPropertyRegistry registry) {
        registry.add("mediassist.storage.documents-root", () -> storage.toString());
    }

    @BeforeEach
    void signIn() throws Exception {
        mvc.perform(post("/api/v1/auth/login").session(session).header("X-CSRF-TOKEN", csrfToken())
                .param("username", "pipeline").param("password", "synthetic-test-only"))
            .andExpect(status().isNoContent());
        token = csrfToken();
    }

    @Test
    void failedExtractionRemainsVisibleAndRetryUsesTheSameRecord() throws Exception {
        String path = upload("%PDF-1.4 invalid".getBytes());
        String extractionId = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            submit(path + "/extract").andExpect(status().isInternalServerError());
            JsonNode result = body(mvc.perform(get(path + "/extraction").session(session))
                .andExpect(status().isOk()).andExpect(jsonPath("$.extractionStatus").value("FAILED")));
            String id = result.get("extractionId").asText();
            if (extractionId != null) assertThat(id).isEqualTo(extractionId);
            extractionId = id;
        }
        assertThat(audits(path)).containsExactly("UPLOADED", "EXTRACTION_STARTED", "EXTRACTION_FAILED",
            "EXTRACTION_STARTED", "EXTRACTION_FAILED");
    }

    @Test
    void uploadThroughCitedAnswerWithAnEmbeddingOutageAndRetry() throws Exception {
        byte[] pdf = syntheticPdf();
        String path = upload(pdf);
        byte[] download = mvc.perform(get(path + "/download").session(session)).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsByteArray();
        assertThat(download).isEqualTo(pdf);
        submit(path + "/extract").andExpect(jsonPath("$.extractionStatus").value("COMPLETED"));
        submit(path + "/chunk").andExpect(jsonPath("$[0].chunkText").value("Test code A17"));

        var vector = new ArrayList<>(Collections.nCopies(1024, 0.0));
        vector.set(0, 1.0);
        when(embeddingClient.embed(anyList(), anyString()))
            .thenThrow(new IllegalStateException("private synthetic error"))
            .thenAnswer(call -> new EmbeddingResult(call.getArgument(1), 1024, List.of(vector)));
        submit(path + "/embeddings").andExpect(status().isInternalServerError());
        assertThat(audits(path)).endsWith("EMBEDDING_STARTED", "EMBEDDING_FAILED");
        submit(path + "/embeddings").andExpect(jsonPath("$.embeddedChunks").value(1));
        submit(path + "/embeddings").andExpect(jsonPath("$.skippedChunks").value(1));
        mvc.perform(post(path + "/semantic-search").session(session).header("X-CSRF-TOKEN", token)
                .contentType("application/json").content("{\"query\":\"code\",\"topK\":1}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.matches[0].chunkText").value("Test code A17"));

        when(llmClient.complete(any())).thenReturn(new LlmCompletionResponse("test-model", "A17 [Chunk 1]"));
        mvc.perform(post(path + "/questions").session(session).header("X-CSRF-TOKEN", token)
                .contentType("application/json").content("{\"question\":\"What code?\",\"topK\":1}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.answer").value("A17 [Chunk 1]"))
            .andExpect(jsonPath("$.sources[0].preview").value("Test code A17"));
        assertThat(audits(path)).contains("DOWNLOADED", "EMBEDDING_COMPLETED", "SEMANTIC_SEARCH_PERFORMED",
            "DOCUMENT_QUESTION_ASKED");
    }

    private String upload(byte[] bytes) throws Exception {
        var patient = body(mvc.perform(post("/api/v1/patients").session(session).header("X-CSRF-TOKEN", token)
                .contentType("application/json").content("""
                    {"mrn":"%s","firstName":"Test","lastName":"Patient","dateOfBirth":"1990-01-01","gender":"UNKNOWN"}
                    """.formatted(UUID.randomUUID())))
            .andExpect(status().isCreated()));
        var document = body(mvc.perform(multipart("/api/v1/patients/{id}/documents/upload", patient.get("id").asText())
                .file(new org.springframework.mock.web.MockMultipartFile("file", "test.pdf", "application/pdf", bytes))
                .param("documentType", "OTHER").session(session).header("X-CSRF-TOKEN", token)
                .header("X-Actor", "spoofed"))
            .andExpect(status().isCreated()));
        return "/api/v1/documents/" + document.get("id").asText();
    }

    private List<String> audits(String path) {
        UUID id = UUID.fromString(path.substring(path.lastIndexOf('/') + 1));
        return jdbc.sql("SELECT action FROM audit_events WHERE entity_id = ? AND actor = 'pipeline' ORDER BY id")
            .param(id).query(String.class).list();
    }

    private String csrfToken() throws Exception {
        return body(mvc.perform(get("/api/v1/auth/session").session(session))).get("csrfToken").asText();
    }

    private ResultActions submit(String path) throws Exception {
        return mvc.perform(post(path).session(session).header("X-CSRF-TOKEN", token));
    }

    private JsonNode body(ResultActions actions) throws Exception {
        return mapper.readTree(actions.andReturn().getResponse().getContentAsString());
    }

    private byte[] syntheticPdf() throws Exception {
        try (PDDocument pdf = new PDDocument()) {
            PDPage page = new PDPage();
            pdf.addPage(page);
            try (var content = new PDPageContentStream(pdf, page)) {
                content.beginText();
                content.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                content.newLineAtOffset(100, 700);
                content.showText("Test code A17");
                content.endText();
            }
            var bytes = new ByteArrayOutputStream();
            pdf.save(bytes);
            return bytes.toByteArray();
        }
    }
}
