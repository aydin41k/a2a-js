import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import type { AgentCard, Message } from '@a2a-js/sdk';
import type { AgentExecutor, ExecutionEventBus } from '@a2a-js/sdk/server';
import {
  RequestContext,
  DefaultRequestHandler,
  InMemoryTaskStore,
} from '@a2a-js/sdk/server';
import { A2AExpressApp } from '@a2a-js/sdk/server/express';
import { runWeatherAgent } from './agents/weather_agent';

interface MessagePart {
  kind: 'text';
  text: string;  
}

interface Skill {
  id: string;
  name: string;
  description: string;
  tags: string[];
}

const skills: Skill[] = [{ 
  id: 'weatherTool',
  name: 'Weather Tool', 
  description: 'Tells you the weather in a city', 
  tags: ['weather', 'city', 'temperature']
}];

const weatherAgentCard: AgentCard = {
  name: 'Weather Agent',
  description: 'An Azerbaijani qədeş who tells you the weather with style and provides responses in a true məhlə uşağı fashion',
  protocolVersion: '0.3.0',
  version: '1.0.0',
  url: 'http://localhost:4000/',
  skills,
  capabilities: {
    streaming: false,
    pushNotifications: false,
    stateTransitionHistory: false,
  },
  defaultInputModes: ["text"],
  defaultOutputModes: ["text"],
};

class WeatherAgentExecutor implements AgentExecutor {
  async execute(requestContext: RequestContext, eventBus: ExecutionEventBus): Promise<void> {
    // The A2A protocol provides the incoming message in requestContext.userMessage
    const userMessage = requestContext.userMessage;
    
    // Messages can have multiple parts, we'll concatenate all text parts
    let userQuery = '';
    if (userMessage.parts && Array.isArray(userMessage.parts)) {
      userQuery = userMessage.parts
        .filter((part: any) => part.kind === 'text')
        .map((part: any) => part.text)
        .join(' ');
    }

    if (!userQuery || userQuery.trim() === '') {
      console.log('No query provided');
      eventBus.finished();
      return;
    }

    console.log(`📨 Received query: ${userQuery}`);

    const agentResponse = await runWeatherAgent(userQuery);
    
    console.log(`🤖 Agent response: ${agentResponse}`);

    const parts: MessagePart[] = [
      {
        kind: 'text',
        text: agentResponse,
      },
    ];

    const responseMessage: Message = {
      kind: 'message',
      messageId: uuidv4(),
      role: 'agent',
      parts,
      contextId: requestContext.contextId,
    };

    eventBus.publish(responseMessage);
    eventBus.finished();
  }

  cancelTask = async (): Promise<void> => {};
}

const agentExecutor = new WeatherAgentExecutor();
const requestHandler = new DefaultRequestHandler(
  weatherAgentCard,
  new InMemoryTaskStore(),
  agentExecutor
);

const appBuilder = new A2AExpressApp(requestHandler);
const expressApp = appBuilder.setupRoutes(express());

expressApp.listen(4000, () => {
  console.log(`🚀 Server started on http://localhost:4000`);
});