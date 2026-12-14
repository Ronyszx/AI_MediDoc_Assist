package com.mediassist.platform.access;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mediassist.platform.access.api.SessionController;
import com.mediassist.platform.access.infrastructure.SecurityConfiguration;
import com.mediassist.platform.documentembedding.api.DocumentEmbeddingController;
import com.mediassist.platform.documentembedding.api.dto.SemanticSearchRequest;
import com.mediassist.platform.documentembedding.application.DocumentEmbeddingApplicationService;
import com.mediassist.platform.documentqa.api.DocumentQaController;
import com.mediassist.platform.documentqa.api.dto.DocumentQuestionRequest;
import com.mediassist.platform.documentqa.application.DocumentQaApplicationService;
import com.mediassist.platform.patient.api.PatientController;
import com.mediassist.platform.patient.application.PatientApplicationService;
import com.mediassist.platform.patient.domain.PatientStatus;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest({SessionController.class, PatientController.class, DocumentQaController.class,
    DocumentEmbeddingController.class})
@Import({SecurityConfiguration.class, WorkspaceSecurityTest.Accounts.class})
class WorkspaceSecurityTest {

    private static final UUID ID = UUID.randomUUID();
    private static final String PATIENTS = "/api/v1/patients";
    private static final String DOCUMENT = "/api/v1/documents/" + ID;
    private static final String AUTH = "/api/v1/auth/";
    private static final String CSRF = "X-CSRF-TOKEN";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @MockitoBean PatientApplicationService patients;
    @MockitoBean DocumentQaApplicationService questions;
    @MockitoBean DocumentEmbeddingApplicationService embeddings;

    @TestConfiguration
    static class Accounts {
        @Bean
        UserDetailsService testUsers(PasswordEncoder encoder) {
            return new InMemoryUserDetailsManager(User.withUsername("alex")
                .password(encoder.encode("test-only-password")).roles("EDITOR").build());
        }
    }

    @Test
    void anonymousClientsCannotReadRecordsOrDownloadFiles() throws Exception {
        for (String path : new String[]{PATIENTS, DOCUMENT, DOCUMENT + "/download", DOCUMENT + "/text",
                DOCUMENT + "/chunks", DOCUMENT + "/embeddings", "/api-docs"}) {
            mvc.perform(get(path).header("X-Actor", "editor"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.path").value(path));
        }
        verifyNoInteractions(patients);
    }

    @Test
    void signInRotatesTheSessionAndOnlyTheAuthenticatedAccountCanBeTheActor() throws Exception {
        MockHttpSession session = new MockHttpSession();
        String anonymousToken = sessionToken(session, false);
        String oldId = session.getId();

        mvc.perform(post(AUTH + "login").session(session).header(CSRF, anonymousToken)
                .param("username", "alex").param("password", "test-only-password"))
            .andExpect(status().isNoContent());
        assertThat(session.getId()).isNotEqualTo(oldId);
        String token = sessionToken(session, true);

        mvc.perform(post(PATIENTS).session(session).header(CSRF, anonymousToken))
            .andExpect(status().isForbidden());
        mvc.perform(patch(PATIENTS + "/" + ID + "/status").session(session).header(CSRF, token)
                .header("X-Actor", "someone-else")
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ACTIVE\"}"))
            .andExpect(status().isOk());
        verify(patients).changePatientStatus(ID, PatientStatus.ACTIVE, "alex");

        mvc.perform(post(AUTH + "logout").session(session).header(CSRF, token))
            .andExpect(status().isNoContent());
        assertThat(session.isInvalid()).isTrue();
    }

    @Test
    void failedLoginAndExpiredSessionDoNotAuthorizeWrites() throws Exception {
        mvc.perform(post(AUTH + "login").with(csrf())
                .param("username", "alex").param("password", "wrong"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.message").value("Invalid username or password."));
        mvc.perform(post(PATIENTS).header(CSRF, "stale")).andExpect(status().isUnauthorized());
        mvc.perform(post(PATIENTS).with(user("alex").roles("EDITOR"))).andExpect(status().isForbidden());
        verifyNoInteractions(patients);
    }

    @Test
    void reviewersCanReadSearchAndAskButCannotModifyOrPrepareDocuments() throws Exception {
        var reviewer = user("sam").roles("REVIEWER");
        mvc.perform(get(PATIENTS).with(reviewer)).andExpect(status().isOk());
        for (String path : new String[]{PATIENTS, PATIENTS + "/" + ID + "/documents/upload",
                DOCUMENT + "/extract", DOCUMENT + "/chunk", DOCUMENT + "/embeddings"}) {
            mvc.perform(post(path).with(reviewer).with(csrf())).andExpect(status().isForbidden());
        }
        mvc.perform(patch(PATIENTS + "/" + ID + "/status").with(reviewer).with(csrf()))
            .andExpect(status().isForbidden());
        mvc.perform(post(DOCUMENT + "/questions").with(reviewer).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"question\":\"When?\",\"topK\":3}"))
            .andExpect(status().isOk());
        verify(questions).answerQuestion(ID, new DocumentQuestionRequest("When?", 3), "sam");
        mvc.perform(post(DOCUMENT + "/semantic-search").with(reviewer).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"query\":\"date\",\"topK\":3}"))
            .andExpect(status().isOk());
        verify(embeddings).semanticSearch(ID, new SemanticSearchRequest("date", 3), "sam");
    }

    private String sessionToken(MockHttpSession session, boolean editor) throws Exception {
        var result = mvc.perform(get(AUTH + "session").session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.canEdit").value(editor))
            .andExpect(jsonPath("$.csrfToken").isNotEmpty())
            .andReturn();
        return mapper.readTree(result.getResponse().getContentAsString()).get("csrfToken").asText();
    }
}
