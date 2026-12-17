package ec.edu.uce.skillcheck.core.cache;

import java.lang.reflect.Method;
import org.springframework.cache.interceptor.KeyGenerator;
import org.springframework.cache.interceptor.SimpleKey;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Builds cache keys from the method name, the caller role and every method argument.
 *
 * <p>The role segment keeps administrative reads separate from public reads, so an entry cached
 * for one audience is never served to the other. Every query parameter participates in the key;
 * no two different searches share an entry. Default methods and parameter lists of different
 * shapes produce different {@link SimpleKey} elements.</p>
 */
public class CatalogCacheKeyGenerator implements KeyGenerator {

    static final String ADMIN_ROLE = "admin";
    static final String PUBLIC_ROLE = "public";

    @Override
    public Object generate(Object target, Method method, Object... params) {
        Object[] parts = new Object[params.length + 2];
        parts[0] = method.getName();
        parts[1] = currentRole();
        System.arraycopy(params, 0, parts, 2, params.length);
        return new SimpleKey(parts);
    }

    /**
     * Collapses the authenticated principal to the two audiences of the catalog: administrators
     * and everyone else (anonymous or regular users), who share the public visibility rules.
     */
    static String currentRole() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            return PUBLIC_ROLE;
        }
        boolean admin = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
        return admin ? ADMIN_ROLE : PUBLIC_ROLE;
    }
}
