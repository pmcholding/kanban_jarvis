const fetch = require('node-fetch');

async function testWebhook() {
  try {
    const response = await fetch('https://kanbanjarvis.replit.dev/api/webhook/chatwoot', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event: 'conversation_created',
        payload: {
          conversation: {
            id: 12345,
            messages: [{ content: 'Olá, gostaria de informações sobre o serviço!' }]
          },
          contact: {
            name: 'Cliente Teste Webhook',
            email: 'cliente@teste.com',
            phone_number: '(11) 98765-4321'
          },
          account: {
            id: 1
          }
        }
      }),
    });
    
    const data = await response.json();
    console.log('Resposta do webhook:', data);
  } catch (error) {
    console.error('Erro ao testar webhook:', error);
  }
}

testWebhook();