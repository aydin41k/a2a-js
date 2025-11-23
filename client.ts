import { A2AClient } from '@a2a-js/sdk/client';
import type { Message, MessageSendParams } from '@a2a-js/sdk';
import { v4 as uuidv4 } from 'uuid';

async function run() {
  // Get message from CLI argument
  const message = process.argv.slice(2).join(' ');
  
  if (!message) {
    console.error('Usage: node client.ts <message>');
    process.exit(1);
  }

  // Agent's Agent Card URL.
  const client = await A2AClient.fromCardUrl('http://localhost:4000/.well-known/agent-card.json');

  const sendParams: MessageSendParams = {
    message: {
      messageId: uuidv4(),
      role: 'user',
      parts: [{ kind: 'text', text: message }],
      kind: 'message',
    },
  };

  const response = await client.sendMessage(sendParams);

  if ('error' in response) {
    console.error('Error:', response.error.message);
  } else {
    const result = response.result as Message;
    const firstPart = result.parts[0];
    if (firstPart.kind === 'text') {
      console.log('Agent response:', firstPart.text);
    } else {
      console.log('Agent response:', firstPart);
    }
  }
}

await run();