# Security Specification — Chapultepec Voleibol · VolleyMind

## 1. Data Invariants
1. Only authenticated Google accounts with `email_verified == true` may read or write any Firestore document.
2. Only `rmezag@bcedu.mx` holds the `entrenador` role; athletes cannot self-assign `rol == 'entrenador'` during account creation or profile updates.
3. PII (`email`, `telefono_tutor`, `nombre_tutor`, `fecha_nacimiento`) in `/usuarios/{userId}` can only be read by the document owner (`uid == userId`) or the verified Head Coach (`rmezag@bcedu.mx`).
4. Every `Meta` and `DiarioEntrada` must reference an existing `/usuarios/{uid}` and enforce `atleta_id == request.auth.uid` on creation.
5. Athletes can never set or modify `estado_entrenador`, `feedback_entrenador`, `fecha_evaluacion`, or `leido_por_entrenador`.
6. Once a `Meta` reaches terminal state `'Lograda'`, athletes cannot alter its status, rating, or coach feedback; they may only mark `feedback_leido_atleta: true` to dismiss unread feedback notifications.

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Unverified Email Admin Spoof**: Sign-in token claims `email: "rmezag@bcedu.mx"` with `email_verified: false` attempting `list /usuarios` -> **DENIED**.
2. **Self-Assigned Coach Role**: Athlete creates `/usuarios/{uid}` with `rol: "entrenador"` -> **DENIED**.
3. **Privilege Escalation Update**: Athlete updates `/usuarios/{uid}` changing `rol` from `"atleta"` to `"entrenador"` -> **DENIED**.
4. **Cross-Athlete PII Read**: Athlete A attempts `get /usuarios/{athleteB_uid}` -> **DENIED**.
5. **Blanket Roster List**: Athlete A runs `list /usuarios` without filtering to own `id == uid` -> **DENIED**.
6. **Shadow Field Injection**: Athlete creates `/metas/{id}` with extra ghost field `isApproved: true` -> **DENIED**.
7. **Athlete Self-Approval on Create**: Athlete creates `/metas/{id}` with `estado_entrenador: "Lograda"` -> **DENIED**.
8. **Athlete Overwriting Coach Feedback**: Athlete updates `/metas/{id}` modifying `feedback_entrenador` or `estado_entrenador` -> **DENIED**.
9. **Impersonated Diary Entry**: Athlete A creates `/diario_entradas/{id}` with `atleta_id: athleteB_uid` -> **DENIED**.
10. **Oversized Note Exhaustion**: Athlete creates `/diario_entradas/{id}` with 5,000-char `nota_positiva` (> 200 maxLength) -> **DENIED**.
11. **Athlete Marking Diary Read**: Athlete updates `/diario_entradas/{id}` setting `leido_por_entrenador: true` -> **DENIED**.
12. **Terminal State Bypass**: Athlete updates a `Meta` whose `estado_entrenador` is already `'Lograda'` -> **DENIED**.
