// src/utils/validators/auth.ts

export interface ValidationError {
  [key: string]: string;
}

/**
 * Validates login form data
 * @param email 
 * @param password 
 * @returns 
 */
export const validateLogin = (email: string, password: string): ValidationError => {
  const errors: ValidationError = {};
  
  // Standard email regex
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  
  if (!email || !email.trim()) {
    errors.email = 'login.email_required';
  } else if (!emailRegex.test(email)) {
    errors.email = 'login.email_invalid';
  }
  
  if (!password || !password.trim()) {
    errors.password = 'login.password_required';
  } else if (password.length < 6) {
    errors.password = 'login.password_too_short';
  } else {
    // Basic complexity: at least one letter and one number
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    if (!hasLetter || !hasNumber) {
      errors.password = 'login.password_complexity';
    }
  }
  
  return errors;
};
