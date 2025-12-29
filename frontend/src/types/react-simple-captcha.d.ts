declare module 'react-simple-captcha' {
  export function loadCaptchaEnginge(length: number): void;
  export function LoadCanvasTemplate(): JSX.Element;
  export function validateCaptcha(userValue: string): boolean;
  export function LoadCanvasTemplateNoReload(): JSX.Element;
  export function reloadCaptcha(): void;
}