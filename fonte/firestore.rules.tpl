rules_version = '2';
// Painel de Lucro: só entra quem está na lista do dono (abaixo) ou foi liberado por ele no painel.
service cloud.firestore {
  match /databases/{database}/documents {
    function logado() { return request.auth != null && request.auth.token.email != null; }
    function email() { return request.auth.token.email.lower(); }
    // E-mail do dono do painel (pode ter mais de um, separados por vírgula):
    function dono() { return logado() && email() in [__DONOS__]; }
    function acesso() { return /databases/$(database)/documents/acesso/$(email()); }
    // quem foi liberado precisa ter confirmado o e-mail pelo link que recebeu
    function membro() { return logado() && request.auth.token.email_verified == true && exists(acesso()); }
    function editor() { return dono() || (membro() && get(acesso()).data.edita == true); }

    match /painel/{caminho=**} {
      allow read: if dono() || membro();
      allow write: if editor();
    }
    match /acesso/{pessoa} {
      allow read: if dono() || (logado() && email() == pessoa);
      allow write: if dono();
    }
  }
}
