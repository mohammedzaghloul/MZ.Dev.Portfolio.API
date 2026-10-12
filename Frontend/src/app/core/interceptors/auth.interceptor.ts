import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (typeof window !== 'undefined') {
    // Sessions live in localStorage ("remember me") or sessionStorage — both
    // are valid tokens for API calls.
    const token = localStorage.getItem('ld_token') ?? sessionStorage.getItem('ld_token');
    if (token) {
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    }
  }
  return next(req);
};
