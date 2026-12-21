
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.security.MessageDigest;
import java.security.SecureRandom;
import javax.crypto.Cipher;

public class SafeTest {

    public String getPassword() {
        return System.getenv("DB_PASSWORD");
    }

    public MessageDigest secureHash() throws Exception {
        return MessageDigest.getInstance("SHA-256");
    }

    public void safeSQL(
        Connection connection,
        String username
    ) throws Exception {

        String query =
            "SELECT * FROM users WHERE name = ?";

        try (PreparedStatement stmt =
                connection.prepareStatement(query)) {

            stmt.setString(1, username);
            stmt.executeQuery();
        }
    }

    public Cipher secureEncryption() throws Exception {
        return Cipher.getInstance("AES/GCM/NoPadding");
    }

    public byte[] secureRandomBytes() {
        SecureRandom random = new SecureRandom();

        byte[] bytes = new byte[32];
        random.nextBytes(bytes);

        return bytes;
    }

    public static void main(String[] args) {
        System.out.println("Security test");
    }
}
