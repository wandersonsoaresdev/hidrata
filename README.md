# Hidrata 💧

App (PWA) para lembrar de beber a quantidade de água que seu corpo precisa, nas horas certas. Feito para ficar na Tela de Início do iPhone.

**Abrir:** https://wandersonsoaresdev.github.io/hidrata/

## Instalar no iPhone
1. Abra o link acima no **Safari**.
2. Toque em **Compartilhar** → **Adicionar à Tela de Início**.
3. Abra o Hidrata pela Tela de Início e responda às perguntas iniciais.

## Lembretes
- **Calendário (recomendado):** em *Agenda* → *Adicionar ao Calendário*. Cria um evento diário com alerta para cada horário; funciona com o app fechado. Faça isso pelo Safari se o botão não abrir dentro do app instalado.
- **Avisos do app:** notificações quando o app está aberto ou recém-usado (iOS 16.4+, app instalado na Tela de Início).

## Como a meta é calculada
- 40 ml/kg (até 17 anos), 35 ml/kg (18–55), 30 ml/kg (56–65), 25 ml/kg (66+)
- Atividade: leve +350 ml, moderada +500 ml, intensa +800 ml
- Clima: quente +300 ml, muito quente +600 ml
- Gestante +300 ml, amamentando +700 ml
- Arredondada para 50 ml, entre 1,5 L e 5 L. Pode ser substituída por uma meta personalizada.

Os horários vão de quando você acorda até 1 h antes de dormir, ≈ 300 ml por vez.
Todos os dados ficam apenas no seu aparelho (localStorage). Estimativas gerais; não substituem orientação médica.

## Desenvolvimento
Site estático, sem build: `python3 -m http.server` e abra `http://localhost:8000`.
Ícones e splash gerados por `python3 tools/make_icons.py` (requer Pillow).
