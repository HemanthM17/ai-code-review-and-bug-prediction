
import java.sql.Statement;
import java.io.ObjectInputStream;
import java.io.InputStream;
import java.util.Random;
import javax.crypto.Cipher;

public class SecurityTest {

    public void testSQL(
        Statement stmt, String username
    ) throws Exception {

        stmt.executeQuery(
            "SELECT * FROM users WHERE name = '" + username + "'"
        );
    }

    public void testCommand(
        String command
    ) throws Exception {

        Runtime.getRuntime().exec(command);
    }

    public Object testDeserialization(
        InputStream input
    ) throws Exception {

        ObjectInputStream stream =
            new ObjectInputStream(input);

        return stream.readObject();
    }

    public Cipher testEncryption() throws Exception {

        return Cipher.getInstance(
            "AES/ECB/PKCS5Padding"
        );
    }

    public int testRandom() {

        Random random = new Random();

        return random.nextInt(1000000);
    }
}
