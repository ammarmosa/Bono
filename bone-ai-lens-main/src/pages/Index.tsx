import { useState } from "react";
import { Upload, Activity, FileText, Download, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import UploadZone from "@/components/UploadZone";
import AnalysisResults from "@/components/AnalysisResults";

interface AnalysisData {
  fracture_detected: boolean;
  fracture_type: string | null;
  affected_area: string | null;
  severity_level: number;
  detailed_analysis: string;
  recommendations: string[];
  medical_disclaimer: string;
}

const Index = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  const { toast } = useToast();

  const handleImageSelect = async (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      setSelectedImage(e.target?.result as string);
      setAnalysis(null);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!selectedImage) {
      toast({
        title: "No Image Selected",
        description: "Please upload an X-ray image first.",
        variant: "destructive",
      });
      return;
    }

    setIsAnalyzing(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('analyze-xray', {
        body: { imageBase64: selectedImage }
      });

      if (error) {
        console.error('Analysis error:', error);
        throw error;
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      if (data?.success && data?.analysis) {
        setAnalysis(data.analysis);
        toast({
          title: "Analysis Complete",
          description: "X-ray analysis has been completed successfully.",
        });
      } else {
        throw new Error('Invalid response from analysis service');
      }

    } catch (error) {
      console.error('Error analyzing X-ray:', error);
      toast({
        title: "Analysis Failed",
        description: error instanceof Error ? error.message : "Failed to analyze X-ray. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleExportJSON = () => {
    if (!analysis) return;

    const exportData = {
      image: "xray_analysis.jpg",
      timestamp: new Date().toISOString(),
      ...analysis
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xray-analysis-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: "Export Successful",
      description: "Analysis report has been downloaded.",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <Activity className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">AI Bone Fracture Detector</h1>
              <p className="text-sm text-muted-foreground">Medical Imaging Assistant</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Left Column - Upload & Preview */}
          <div className="space-y-6">
            <Card className="p-6 bg-card border-border">
              <h2 className="text-xl font-semibold mb-4 text-foreground flex items-center gap-2">
                <Upload className="h-5 w-5 text-primary" />
                Upload X-ray Image
              </h2>
              
              <UploadZone onImageSelect={handleImageSelect} />

              {selectedImage && (
                <div className="mt-6">
                  <h3 className="text-sm font-medium mb-3 text-foreground">Preview</h3>
                  <div className="relative rounded-lg overflow-hidden border border-border bg-muted">
                    <img 
                      src={selectedImage} 
                      alt="X-ray preview" 
                      className="w-full h-auto"
                    />
                  </div>
                  
                  <Button 
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                    className="w-full mt-4"
                    size="lg"
                  >
                    {isAnalyzing ? (
                      <>
                        <Activity className="mr-2 h-5 w-5 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Activity className="mr-2 h-5 w-5" />
                        Analyze X-ray
                      </>
                    )}
                  </Button>
                </div>
              )}
            </Card>
          </div>

          {/* Right Column - Results */}
          <div className="space-y-6">
            {analysis ? (
              <>
                <AnalysisResults analysis={analysis} />
                
                <Card className="p-6 bg-card border-border">
                  <h3 className="text-lg font-semibold mb-4 text-foreground flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    Export Report
                  </h3>
                  <Button 
                    onClick={handleExportJSON}
                    variant="outline"
                    className="w-full"
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Download JSON Report
                  </Button>
                </Card>
              </>
            ) : (
              <Card className="p-12 bg-card border-border border-dashed">
                <div className="text-center text-muted-foreground">
                  <Activity className="h-16 w-16 mx-auto mb-4 opacity-20" />
                  <p className="text-lg">No analysis yet</p>
                  <p className="text-sm mt-2">Upload an X-ray image and click "Analyze X-ray" to begin</p>
                </div>
              </Card>
            )}
          </div>
        </div>

        {/* Medical Disclaimer */}
        <Card className="mt-8 p-6 bg-destructive/10 border-destructive/20">
          <h3 className="text-lg font-semibold mb-2 text-destructive flex items-center gap-2">
            ⚠️ Medical Disclaimer
          </h3>
          <p className="text-sm text-foreground/90">
            This AI system is a research prototype and not a certified medical diagnostic tool. 
            All results should be reviewed by qualified medical professionals. This system is for 
            educational and research purposes only and should not be used as a substitute for 
            professional medical advice, diagnosis, or treatment.
          </p>
        </Card>
      </main>
    </div>
  );
};

export default Index;