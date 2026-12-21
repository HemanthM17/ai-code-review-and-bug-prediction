
import java.security.MessageDigest;

public class Main {
    public static void main(String[] args) throws Exception {

        String password = "admin123";

        MessageDigest md5 = MessageDigest.getInstance("MD5");

        MessageDigest sha1 = MessageDigest.getInstance("SHA-1");

        System.out.println(password);
        System.out.println(md5.getAlgorithm());
        System.out.println(sha1.getAlgorithm());
    }
}
