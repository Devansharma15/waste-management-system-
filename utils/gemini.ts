import { GoogleGenerativeAI } from '@google/generative-ai';

export async function classifyWasteWithGemini(imageBase64: string, fileType: string) {
  try {
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('Missing Gemini API key');
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    // Using the latest model that supports image analysis
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    // Convert base64 to a format Gemini can understand
    const base64Data = imageBase64.split(',')[1] || imageBase64;
    const mimeType = fileType || 'image/jpeg';
    
    const prompt = `Analyze this image of waste and return a JSON object with the following structure:
    {
      "wasteType": "plastic" | "paper" | "metal",
      "quantity": "string",
      "confidence": number
    }
    
    For wasteType, only use one of: plastic, paper, or metal.
    For quantity, provide a short string estimate (e.g., "2 kg", "a few items").
    For confidence, provide a number between 0 and 1.`;

    // Generate content with the image and prompt
    const result = await model.generateContent({
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: base64Data
              }
            }
          ]
        }
      ]
    });
    
    const response = await result.response;
    const text = response.text();
    
    // Extract JSON from the response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Could not parse response from Gemini');
    }
    
    const parsed = JSON.parse(jsonMatch[0]);
    const validTypes = ['plastic', 'paper', 'metal'];
    const wasteType = (parsed.wasteType || '').toLowerCase();
    
    if (!validTypes.includes(wasteType)) {
      throw new Error('Invalid waste type in response');
    }

    return {
      wasteType,
      quantity: parsed.quantity || 'unknown',
      confidence: parsed.confidence ?? 0,
    };
  } catch (error) {
    console.error('Error in classifyWasteWithGemini:', error);
    throw error;
  }
}
