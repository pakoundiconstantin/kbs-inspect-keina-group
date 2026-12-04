package com.keinagroup.kbs.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import jakarta.validation.Validation;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {
    @Mock
    private AppUserRepository users;

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private SecurityContextRepository securityContextRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private AuthController authController;

    private void stubSuccessfulAuthentication() {
        AppUser technician = new AppUser(
                "tech1", "Technicien Test", "tech@example.com", "bcrypt-hash", UserRole.TECHNICIAN);
        Authentication authentication = UsernamePasswordAuthenticationToken.authenticated(
                technician, null, technician.getAuthorities());
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenReturn(authentication);
    }

    @Test
    void registrationCreatesTechnicianAndStartsAuthenticatedSession() {
        stubSuccessfulAuthentication();
        when(users.existsByEmailIgnoreCase("tech@example.com")).thenReturn(false);
        when(passwordEncoder.encode("strong-password-123")).thenReturn("bcrypt-hash");
        when(users.save(any(AppUser.class))).thenAnswer(invocation -> invocation.getArgument(0));
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        RegisterTechnicianRequest registration = new RegisterTechnicianRequest(
                "Technicien Test", "TECH@example.com", "strong-password-123");

        AuthController.UserResponse created =
                authController.register(registration, request, response);

        assertEquals("tech@example.com", created.email());
        assertEquals(UserRole.TECHNICIAN, created.role());
        verify(securityContextRepository).saveContext(any(), org.mockito.ArgumentMatchers.same(request),
                org.mockito.ArgumentMatchers.same(response));
    }

    @Test
    void loginAuthenticatesWithNormalizedEmail() {
        stubSuccessfulAuthentication();
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        LoginRequest login = new LoginRequest(" TECH@EXAMPLE.COM ", "strong-password-123");

        AuthController.UserResponse authenticated = authController.login(login, request, response);

        ArgumentCaptor<UsernamePasswordAuthenticationToken> token =
                ArgumentCaptor.forClass(UsernamePasswordAuthenticationToken.class);
        verify(authenticationManager).authenticate(token.capture());
        assertEquals("tech@example.com", token.getValue().getPrincipal());
        assertEquals("tech@example.com", authenticated.email());
    }

    @Test
    void technicianRegistrationAcceptsEightCharacterPasswords() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            RegisterTechnicianRequest tooShort =
                    new RegisterTechnicianRequest("Technicien Test", "tech@example.com", "1234567");
            RegisterTechnicianRequest minimumLength =
                    new RegisterTechnicianRequest("Technicien Test", "tech@example.com", "12345678");

            assertFalse(validator.validate(tooShort).isEmpty());
            assertTrue(validator.validate(minimumLength).isEmpty());
        }
    }

    @Test
    void administratorCannotSignIntoTheTechnicianApplication() {
        AppUser admin = new AppUser("admin1", "Administrateur", "admin@example.com", "hash", UserRole.ADMIN);
        Authentication authentication = UsernamePasswordAuthenticationToken.authenticated(
                admin, null, admin.getAuthorities());
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenReturn(authentication);

        assertThrows(
                ResponseStatusException.class,
                () -> authController.login(
                        new LoginRequest("admin@example.com", "password123"),
                        new MockHttpServletRequest(),
                        new MockHttpServletResponse()));
    }
}
