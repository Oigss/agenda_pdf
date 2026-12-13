// ID do cliente OAuth ("Aplicativo da Web") desta cópia do app.
// Para usar outro, defina VITE_GOOGLE_CLIENT_ID nas variáveis do repositório no GitHub.
// Ele só funciona nos endereços cadastrados no Google Cloud (origens autorizadas).
const ID_DESTA_COPIA = '758233956322-uv1a5jv8oogc14r9tqu7sq31lc7ije3g.apps.googleusercontent.com';

export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID || ID_DESTA_COPIA;

export const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
];

export const REPO_URL: string = import.meta.env.VITE_REPO_URL || 'https://github.com/iasenai1111-ux/agenda_pdf';
