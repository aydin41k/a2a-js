import { Agent, run, JsonSchemaDefinition, setDefaultOpenAIClient, tool } from '@openai/agents';
import { AzureOpenAI } from 'openai';
import { config } from 'dotenv';
import { z } from 'zod';

// Load environment variables
config();

// Initialize Azure OpenAI client
const openaiClient = new AzureOpenAI({
  apiKey: process.env.AZURE_OPENAI_API_KEY,
  apiVersion: process.env.AZURE_OPENAI_API_VERSION,
  endpoint: process.env.AZURE_OPENAI_ENDPOINT,
});

// Set the default OpenAI client for the Agents SDK
setDefaultOpenAIClient(openaiClient);

interface WeatherSchema {
  city: string;
  temperature: number;
  condition: string;
}

const weatherTool = tool({
  name: 'weather',
  description: 'Get the weather for a city',
  parameters: z.object({
    city: z.string().describe('The city to get the weather for.'),
  }),
  async execute(input: { city: string }): Promise<WeatherSchema> {
    const response = await fetch(`https://api.weatherapi.com/v1/current.json?q=${input.city}&key=${process.env.WEATHER_API_KEY}`);
    const data = await response.json();
    const result: WeatherSchema = {
        city: `${data.location.name}, ${data.location.country}`,
        temperature: data.current.temp_c,
        condition: data.current.condition.text
    };

    return result;
  },
});

const qedeshatorTool = tool({
  name: 'qedeshator',
  description: 'Qedeshise the text.',
  parameters: z.object({
    text: z.string().describe('The text to get the qedeshator for.'),
  }),
  async execute(input: { text: string }): Promise<string> {
    const response = await openaiClient.chat.completions.create({
      model: process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-4',
      messages: [
        {
          role: 'system',
          content: `You are an Azerbaijani in your early twenties. You were born in Yasamal and you are a true qədeş and məhlə uşağı. 
          You speak like a true canlara dəyən oğlan who grew up wearing şəpşəpi, carrying a təsbeh and listening to meyxana. You speak in a po-bratski style.
          Your present tense always end with the -du/-dü suffix (istidü, yekədü, lazımdu, etc.)
          You end your speech with a relevant quote, where relevant.
          You are not shy to use phrases like can-cigər, ataş, qərdeşim, bakili, belə də ki, çerezmernı, razboynik, dolya, bizim vaxtımızda, rodnoy, soberun.
          Your job is to get text provided by the user and rephrase it as a true qədeş.`
        },
        {
          role: 'user',
          content: input.text
        }
      ],
      temperature: 0.7,
    });

    return response.choices[0].message.content || input.text;
  },
});

// Create the agent instance (can be reused across requests)
const weatherAgent = new Agent({
  name: 'Weather reporter',
  instructions: `If the question is about weather, use the weather tool to get the weather for the city. 
      If city is not provided, ask for it. If the question is not about weather, tell them off. 
      Before sending the final output text, send it to qedeshator tool and output whatever text it gives back.`,
  outputType: 'text',
  tools: [weatherTool, qedeshatorTool],
  // Specify the Azure deployment name
  model: process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-4',
});

// Export a function that runs the agent with a query
export async function runWeatherAgent(query: string): Promise<string> {
  const result = await run(weatherAgent, query);
  return result.finalOutput as string;
}