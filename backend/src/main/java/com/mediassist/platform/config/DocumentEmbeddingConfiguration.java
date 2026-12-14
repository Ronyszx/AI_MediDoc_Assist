package com.mediassist.platform.config;

import com.mediassist.platform.documentembedding.infrastructure.client.DocumentEmbeddingProperties;
import java.time.Duration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
@EnableConfigurationProperties(DocumentEmbeddingProperties.class)
public class DocumentEmbeddingConfiguration {

    @Bean
    public RestClient embeddingRestClient(RestClient.Builder builder) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofMinutes(3));
        return builder.requestFactory(factory).build();
    }
}
