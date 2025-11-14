// Edge function for X-ray analysis using Gemini Vision API

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageBase64 } = await req.json();
    
    if (!imageBase64) {
      return new Response(
        JSON.stringify({ error: 'No image provided' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      console.error('LOVABLE_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'AI service not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Analyzing X-ray image with Gemini Vision...');

    // System prompt for medical analysis
    const systemPrompt = `You are a medical imaging analysis assistant specialized in interpreting X-ray images of bones.
Your task is to analyze the uploaded X-ray image and provide a structured diagnostic report.

Analysis Steps:
1. Identify whether a fracture exists or not
2. If a fracture exists:
   - Specify the affected bone(s) and region (e.g., mid-shaft radius, distal ulna, femur neck)
   - Describe the fracture type (simple, transverse, oblique, spiral, comminuted, greenstick)
   - Determine severity level: 0=Normal, 1=Mild, 2=Moderate, 3=Severe/comminuted/displaced
3. Provide detailed radiological analysis in medical English
4. Offer clinical recommendations

Response Format - Return ONLY valid JSON with this exact structure:
{
  "fracture_detected": boolean,
  "fracture_type": "string or null",
  "affected_area": "string or null",
  "severity_level": 0-3,
  "detailed_analysis": "string",
  "recommendations": ["string array"],
  "medical_disclaimer": "This AI system is a research prototype and not a certified medical diagnostic tool. Please consult a qualified physician for proper diagnosis and treatment."
}

Rules:
- Use clear professional medical language (radiology style)
- Never invent data; only infer from visible X-ray features
- Always include severity_level even if no fracture
- If no fracture: severity_level=0, detailed_analysis="No visible fracture or dislocation. Bone alignment preserved."
- Keep tone formal and objective`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Please analyze this X-ray image for fractures.'
              },
              {
                type: 'image_url',
                image_url: {
                  url: imageBase64
                }
              }
            ]
          }
        ],
        temperature: 0.3,
        max_tokens: 2000
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'AI credits exhausted. Please add credits to continue.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ error: 'AI analysis failed' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();
    const analysisText = data.choices?.[0]?.message?.content;

    if (!analysisText) {
      console.error('No analysis content returned');
      return new Response(
        JSON.stringify({ error: 'No analysis generated' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Raw analysis:', analysisText);

    // Parse JSON from response
    let analysis;
    try {
      // Try to extract JSON from markdown code blocks if present
      const jsonMatch = analysisText.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
      const jsonText = jsonMatch ? jsonMatch[1] : analysisText;
      analysis = JSON.parse(jsonText);
    } catch (parseError) {
      console.error('JSON parse error:', parseError);
      console.error('Failed to parse:', analysisText);
      
      // Fallback: Create structured response from text
      analysis = {
        fracture_detected: analysisText.toLowerCase().includes('fracture'),
        fracture_type: null,
        affected_area: null,
        severity_level: 0,
        detailed_analysis: analysisText,
        recommendations: ['Please consult with a qualified radiologist for proper diagnosis'],
        medical_disclaimer: 'This AI system is a research prototype and not a certified medical diagnostic tool. Please consult a qualified physician for proper diagnosis and treatment.'
      };
    }

    console.log('Successfully analyzed X-ray');

    return new Response(
      JSON.stringify({ success: true, analysis }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in analyze-xray function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});