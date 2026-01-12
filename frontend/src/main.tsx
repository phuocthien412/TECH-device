import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/ui-components.css'
import App from './App.tsx'

// Global error handlers for unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled promise rejection:', event.reason);
  
  // Prevent the error from causing the page to crash
  event.preventDefault();
  
  // Optionally show a user-friendly error message
  if (event.reason && typeof event.reason === 'object' && 'message' in event.reason) {
    console.error('Promise rejection message:', event.reason.message);
  }
});

// Global error handler for JavaScript errors
window.addEventListener('error', (event) => {
  console.error('Global JavaScript error:', event.error);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
