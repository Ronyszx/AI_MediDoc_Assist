package com.mediassist.platform.documentembedding.infrastructure.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withBadRequest;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

@ExtendWith(OutputCaptureExtension.class)
class HttpEmbeddingClientTest {

    @Test
    void upstreamErrorsDoNotExposePassages(CapturedOutput logs) {
        var builder = RestClient.builder();
        var properties = new DocumentEmbeddingProperties();
        var server = MockRestServiceServer.bindTo(builder).build();
        var client = new HttpEmbeddingClient(builder.build(), properties);
        String sensitive = "synthetic-private-passage";
        server.expect(requestTo(properties.getEndpointUrl())).andRespond(withBadRequest().body(sensitive));

        assertThatThrownBy(() -> client.embed(List.of(sensitive), properties.getModelName()))
            .isInstanceOf(EmbeddingClientException.class)
            .hasMessageContaining("HTTP 400")
            .hasNoCause();
        assertThat(logs.getAll()).doesNotContain(sensitive);
        server.verify();
    }
}
