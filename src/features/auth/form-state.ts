export type AuthFormState = { error: string | null };

export const initialAuthFormState: AuthFormState = { error: null };

export type ForgotPasswordState = {
  error: string | null;
  sent: boolean;
};

export const initialForgotPasswordState: ForgotPasswordState = {
  error: null,
  sent: false,
};
