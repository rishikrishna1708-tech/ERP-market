package com.marketflow.erp.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.FirebaseAuth;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

@Configuration
public class FirebaseConfig {
    @Bean
    public FirebaseApp firebaseApp(
            @Value("${firebase.project-id:}") String projectId,
            @Value("${firebase.service-account-path:}") String serviceAccountPath) throws IOException {
        if (projectId == null || projectId.isBlank()) {
            throw new IllegalStateException(
                    "Firebase is not configured: set FIREBASE_PROJECT_ID in backend/.env (expected project: erp-gro).");
        }

        for (FirebaseApp existing : FirebaseApp.getApps()) {
            if ("marketflow".equals(existing.getName())) {
                return existing;
            }
        }

        GoogleCredentials credentials;
        if (serviceAccountPath != null && !serviceAccountPath.isBlank()) {
            Path credentialFile = Path.of(serviceAccountPath.trim()).toAbsolutePath().normalize();
            if (!Files.isRegularFile(credentialFile) || !Files.isReadable(credentialFile)) {
                throw new IllegalStateException(
                        "Firebase Admin credentials were not found or are not readable. Check FIREBASE_SERVICE_ACCOUNT_PATH in backend/.env. Keep the JSON outside the project folder.");
            }
            try (var input = Files.newInputStream(credentialFile)) {
                credentials = GoogleCredentials.fromStream(input);
            } catch (IOException exception) {
                throw new IllegalStateException(
                        "Firebase Admin could not read the service-account JSON. Download a valid service-account key for the configured Firebase project.",
                        exception);
            }
        } else {
            try {
                credentials = GoogleCredentials.getApplicationDefault();
            } catch (IOException exception) {
                throw new IllegalStateException(
                        "Firebase Admin credentials are missing. Set FIREBASE_SERVICE_ACCOUNT_PATH to a service-account JSON stored outside this repository, or configure Google Application Default Credentials.",
                        exception);
            }
        }

        FirebaseOptions options = FirebaseOptions.builder()
                .setCredentials(credentials)
                .setProjectId(projectId.trim())
                .build();
        return FirebaseApp.initializeApp(options, "marketflow");
    }

    @Bean
    public FirebaseAuth firebaseAuth(FirebaseApp firebaseApp) {
        return FirebaseAuth.getInstance(firebaseApp);
    }
}
