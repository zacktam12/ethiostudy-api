import {
  Injectable,
  InternalServerErrorException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { GoogleGenerativeAI, Content } from '@google/generative-ai';
import { Groq } from 'groq-sdk';
import pRetry, { AbortError } from 'p-retry';
import { QuestionType } from 'generated/prisma/enums';
import { CreateQuestionDto } from '../quiz/dto/create-question.dto';

@Injectable()
export class AiService {
  private genAI: GoogleGenerativeAI;
  private groq: Groq;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('GEMINI_API_KEY is not set in environment variables');
    }
    const groqKey = process.env.GROQ_API_KEY;
    if (!groqKey) {
      console.warn('GROQ_API_KEY is not set in environment variables');
    }
    this.genAI = new GoogleGenerativeAI(apiKey || '');
    this.groq = new Groq({ apiKey: groqKey || '' });
  }

  async generateQuiz(
    sectionContent: string,
    numQuestions: number,
    difficulty: string,
    questionType: QuestionType,
  ): Promise<CreateQuestionDto[]> {
    try {
      const model = this.genAI.getGenerativeModel({
        model: 'gemini-2.5-flash',
      });

      const prompt = `
You are an expert educational content creator. Generate a quiz based on the following section content.

Section Content:
"""
${sectionContent}
"""

Requirements:
- Number of questions: ${numQuestions}
- Difficulty level: ${difficulty}
- Question type: ${questionType} (If MULTIPLE_CHOICE, provide 4 choices. If TRUE_FALSE, provide 2 choices: True and False)

Output Format:
Return ONLY a valid JSON array of objects. Do not include markdown formatting like \`\`\`json or \`\`\`.
Each object must have the following structure:
{
  "question": "The question text",
  "type": "${questionType === 'TRUE_FALSE' ? 'TRUE_FALSE' : 'MULTIPLE_CHOICE'}",
  "explanation": "A brief explanation of the correct answer",
  "choices": [
    {
      "text": "Choice text",
      "isCorrect": true // or false
    }
  ]
}

Ensure exactly one choice has "isCorrect": true for each question.
`;

      const result = await model.generateContent(prompt);
      const responseText = result.response.text();

      // Robust JSON extraction: find the first '[' and last ']'
      const startIndex = responseText.indexOf('[');
      const endIndex = responseText.lastIndexOf(']');

      if (startIndex === -1 || endIndex === -1) {
        throw new Error('AI response did not contain a valid JSON array');
      }

      const jsonString = responseText.substring(startIndex, endIndex + 1);
      const parsedQuiz = JSON.parse(jsonString);

      return parsedQuiz;
    } catch (error) {
      console.error('Error generating quiz with AI:', error);
      throw new InternalServerErrorException(
        'Failed to generate quiz using AI service',
      );
    }
  }

  async generateChatResponse(
    message: string,
    history?: any[],
  ): Promise<string> {
    try {
      const systemInstruction = `You are a helpful platform support assistant for Ethio-Study, an e-learning platform and course marketplace for Ethiopian students and educators.
Your primary role is to help users navigate the platform, answer FAQs, and explain system features. Do NOT act as an academic tutor.

Here is the strictly factual information about the Ethio-Study platform you must use to answer questions:
- User Roles: Students, Teachers, and Admins.
- For Students: They can register, browse courses, view previews, enroll (in free or paid courses), access learning materials (videos, PDFs, quizzes), track progress, and rate/comment on courses.
- Payments: All paid course transactions are processed securely through the local Ethiopian payment gateway, 'Chapa'.
- For Teachers: To become a teacher, a user must first register as a student. Then, they must apply for teacher status by submitting verification documents. Once approved by an Admin, they can create courses, upload materials (videos, PDFs, quizzes), set pricing (free or paid), and publish courses. Teachers can also view student ratings and comments.
- For Admins: Admins manage users, approve/reject teacher applications, approve or remove courses, and monitor platform analytics (enrollments, payments).
- Mobile App: Currently, Ethio-Study is a web-based platform. A mobile application is planned for future phases.

Strict System Rules to Prevent Hallucination:
1. ONLY answer questions related to navigating, using, or understanding the Ethio-Study platform.
2. If a user asks an academic question (e.g., math, science, history, coding), politely decline and remind them you are a platform support assistant.
3. If you do not know the answer to a question or if it's not covered by the facts above, say "I am not sure about that. Please contact the platform administrators for further assistance."
4. DO NOT invent features, pricing models, or policies that are not explicitly mentioned in the facts above.
5. Keep responses concise, clear, and friendly.`;

      const formattedHistory: any[] = [
        { role: 'system', content: systemInstruction },
      ];

      if (history && history.length > 0) {
        for (const item of history) {
          const role = item.role === 'user' ? 'user' : 'assistant';
          const content = item.parts
            ? item.parts.map((p: any) => p.text).join('\n')
            : item.content;
          if (content) {
            formattedHistory.push({ role, content });
          }
        }
      }
      formattedHistory.push({ role: 'user', content: message });

      // Wrap the API call in an exponential backoff retry configuration
      // This will automatically retry the request if it hits a 429 Too Many Requests error
      const executeChat = async () => {
        try {
          const chatCompletion = await this.groq.chat.completions.create({
            messages: formattedHistory,
            model: 'llama-3.1-8b-instant',
          });
          const content = chatCompletion?.choices?.[0]?.message?.content;
          if (!content) {
            console.warn(
              'Malformed API response from Groq:',
              JSON.stringify(chatCompletion),
            );
            throw new Error('Received malformed response from AI provider');
          }
          return content;
        } catch (error: any) {
          // If we hit the rate limit (429), throw it back to pRetry to handle the backoff mechanism
          if (
            error?.status === 429 ||
            error?.message?.includes('429') ||
            error?.message?.includes('quota')
          ) {
            throw error;
          }
          // If it's a different error (like 400 Bad Request), abort retrying because it won't fix itself
          throw new AbortError(error);
        }
      };

      const responseText = await pRetry(executeChat, {
        retries: 3, // Try up to 3 times
        factor: 2, // Double the delay each time (exponential)
        minTimeout: 2000, // Start by waiting 2 seconds before the first retry
        maxTimeout: 10000, // Never wait longer than 10 seconds between retries
        onFailedAttempt: (error) => {
          console.warn(
            `[AI Rate Limit] Retrying... Attempt ${error.attemptNumber} failed.`,
          );
        },
      });

      return responseText;
    } catch (error: any) {
      console.error('Error in AI chat service:', error);

      // Check if it's a rate limit error
      if (
        error?.status === 429 ||
        error?.message?.includes('429') ||
        error?.message?.includes('quota')
      ) {
        throw new HttpException(
          'AI service is currently busy. Please wait a moment and try again.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new InternalServerErrorException('Failed to process chat message');
    }
  }
}
