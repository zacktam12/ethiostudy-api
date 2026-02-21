import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { QuestionType } from 'generated/prisma/enums';
import { CreateQuestionDto } from '../quiz/dto/create-question.dto';

@Injectable()
export class AiService {
  private genAI: GoogleGenerativeAI;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('GEMINI_API_KEY is not set in environment variables');
    }
    this.genAI = new GoogleGenerativeAI(apiKey || '');
  }

  async generateQuiz(
    lessonContent: string,
    numQuestions: number,
    difficulty: string,
    questionType: QuestionType,
  ): Promise<CreateQuestionDto[]> {
    try {
      const model = this.genAI.getGenerativeModel({
        model: 'gemini-2.5-flash',
      });

      const prompt = `
You are an expert educational content creator. Generate a quiz based on the following lesson content.

Lesson Content:
"""
${lessonContent}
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
}
