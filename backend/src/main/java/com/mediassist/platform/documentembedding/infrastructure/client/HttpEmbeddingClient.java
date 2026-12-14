package com.mediassist.platform.documentembedding.infrastructure.client;

import com.mediassist.platform.documentembedding.application.EmbeddingClient;
import com.mediassist.platform.documentembedding.application.EmbeddingResult;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

@Component
public class HttpEmbeddingClient implements EmbeddingClient {

    private final RestClient restClient;
    private final DocumentEmbeddingProperties properties;

    private static final Logger log = LoggerFactory.getLogger(HttpEmbeddingClient.class);

    public HttpEmbeddingClient(
        @Qualifier("embeddingRestClient") RestClient restClient,
        DocumentEmbeddingProperties properties
    ) {
        this.restClient = restClient;
        this.properties = properties;
    }

    @Override
    public EmbeddingResult embed(List<String> texts, String modelName) {
        try {
            EmbeddingResponse response = restClient.post()
                .uri(properties.getEndpointUrl())
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.APPLICATION_JSON)
                .body(new EmbeddingRequest(texts, modelName))
                .retrieve()
                .body(EmbeddingResponse.class);

            if (response == null) {
                throw new EmbeddingClientException("Embedding service returned an empty response");
            }

            return new EmbeddingResult(response.model(), response.dimensions(), response.embeddings());
        } catch (RestClientResponseException exception) {
            // Provider error bodies and exception messages may echo submitted passages.
            int status = exception.getStatusCode().value();
            log.warn("Embedding service rejected a batch of {} texts with status {}", texts.size(), status);
            throw new EmbeddingClientException("Embedding service returned HTTP " + status);
        } catch (RestClientException exception) {
            log.warn("Embedding service request failed ({})", exception.getClass().getSimpleName());
            throw new EmbeddingClientException("Unable to obtain embeddings from the embedding service");
        }
    }

    private record EmbeddingRequest(
        List<String> texts,
        String model
    ) {
    }

    private record EmbeddingResponse(
        String model,
        int dimensions,
        List<List<Double>> embeddings
    ) {
    }
}
