package shop;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/auth")
class AuthController {
  record Login(String email, String password) {}
  private final Users users; private final BCryptPasswordEncoder passwords; private final JwtEncoder jwt;
  AuthController(Users u, BCryptPasswordEncoder p, JwtEncoder j) { users = u; passwords = p; jwt = j; }

  @PostMapping("/register") Map<String, String> register(@RequestBody Login in) {
    if (in.email() == null || in.password() == null || in.password().length() < 8)
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    users.insert(new User(in.email(), passwords.encode(in.password()))); // duplicate email fails
    return token(in.email());
  }
  @PostMapping("/login") Map<String, String> login(@RequestBody Login in) {
    var user = users.findById(in.email()).filter(u -> passwords.matches(in.password(), u.passwordHash()))
      .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    return token(user.email());
  }
  private Map<String, String> token(String email) {
    var claims = JwtClaimsSet.builder().subject(email).expiresAt(Instant.now().plusSeconds(3600)).build();
    var params = JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims);
    return Map.of("token", jwt.encode(params).getTokenValue());
  }
}
