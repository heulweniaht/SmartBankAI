package com.smartbank.transaction.config;

import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
public class HttpClientConfiguration {
    @Bean
    @Qualifier("walletRestClient")
    RestClient walletRestClient(
            RestClient.Builder builder,
            @Value("${services.wallet.url}") String baseUrl,
            @Value("${internal.timeout-ms:5000}") long timeoutMs) {
        return create(builder, baseUrl, timeoutMs);
    }

    @Bean
    @Qualifier("accountingRestClient")
    RestClient accountingRestClient(
            RestClient.Builder builder,
            @Value("${services.accounting.url}") String baseUrl,
            @Value("${internal.timeout-ms:5000}") long timeoutMs) {
        return create(builder, baseUrl, timeoutMs);
    }

    @Bean
    @Qualifier("aiRestClient")
    RestClient aiRestClient(
            RestClient.Builder builder,
            @Value("${ai.service.url}") String baseUrl,
            @Value("${ai.service.timeout-ms:3000}") long timeoutMs) {
        return create(builder, baseUrl, timeoutMs);
    }

    private RestClient create(RestClient.Builder builder, String baseUrl, long timeoutMs) {
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(timeoutMs))
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(Duration.ofMillis(timeoutMs));
        return builder.clone().baseUrl(baseUrl).requestFactory(requestFactory).build();
    }
}
