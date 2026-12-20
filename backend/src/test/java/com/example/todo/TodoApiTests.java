package com.example.todo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class TodoApiTests {
    @LocalServerPort
    int port;
    private final HttpClient client = HttpClient.newHttpClient();

    @Test
    void managesTasksAndRejectsInvalidRequests() throws Exception {
        assertEquals(400, request("POST", "/api/todos", "{\"title\":\"   \"}").statusCode());
        assertEquals(400, request("POST", "/api/todos", "{\"title\":\"" + "x".repeat(201) + "\"}").statusCode());

        HttpResponse<String> created = request("POST", "/api/todos", "{\"title\":\"  Buy milk  \"}");
        assertEquals(201, created.statusCode());
        assertTrue(created.body().contains("\"title\":\"Buy milk\""));
        Matcher matcher = Pattern.compile("\"id\"\\s*:\\s*(\\d+)").matcher(created.body());
        assertTrue(matcher.find());
        String path = "/api/todos/" + matcher.group(1);

        assertEquals(400, request("PATCH", path, "{}").statusCode());
        assertTrue(request("GET", "/api/todos", null).body().contains("Buy milk"));
        HttpResponse<String> updated = request("PATCH", path, "{\"completed\":true}");
        assertEquals(200, updated.statusCode());
        assertTrue(updated.body().contains("\"completed\":true"));
        assertEquals(204, request("DELETE", path, null).statusCode());
        assertFalse(request("GET", "/api/todos", null).body().contains("Buy milk"));
        assertEquals(404, request("PATCH", path, "{\"completed\":false}").statusCode());
        assertEquals(404, request("DELETE", path, null).statusCode());
    }

    private HttpResponse<String> request(String method, String path, String body) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
        if (body != null) {
            builder.header("Content-Type", "application/json");
        }
        builder.method(method, body == null
                ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body));
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }
}
