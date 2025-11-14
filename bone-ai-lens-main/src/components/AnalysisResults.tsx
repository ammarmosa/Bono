import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle2, Activity, Stethoscope } from "lucide-react";

interface AnalysisData {
  fracture_detected: boolean;
  fracture_type: string | null;
  affected_area: string | null;
  severity_level: number;
  detailed_analysis: string;
  recommendations: string[];
  medical_disclaimer: string;
}

interface AnalysisResultsProps {
  analysis: AnalysisData;
}

const AnalysisResults = ({ analysis }: AnalysisResultsProps) => {
  const getSeverityBadge = (level: number) => {
    switch (level) {
      case 0:
        return <Badge className="bg-success text-white">Normal (Level 0)</Badge>;
      case 1:
        return <Badge className="bg-info text-white">Mild (Level 1)</Badge>;
      case 2:
        return <Badge className="bg-warning text-white">Moderate (Level 2)</Badge>;
      case 3:
        return <Badge variant="destructive">Severe (Level 3)</Badge>;
      default:
        return <Badge variant="secondary">Unknown</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Detection Status */}
      <Card className="p-6 bg-card border-border">
        <div className="flex items-start gap-4">
          {analysis.fracture_detected ? (
            <AlertCircle className="h-8 w-8 text-destructive flex-shrink-0 mt-1" />
          ) : (
            <CheckCircle2 className="h-8 w-8 text-success flex-shrink-0 mt-1" />
          )}
          <div className="flex-1">
            <h3 className="text-xl font-semibold mb-2 text-foreground">
              {analysis.fracture_detected ? "Fracture Detected" : "No Fracture Detected"}
            </h3>
            {getSeverityBadge(analysis.severity_level)}
            
            {analysis.fracture_type && (
              <div className="mt-4 space-y-2">
                <div>
                  <span className="text-sm font-medium text-muted-foreground">Fracture Type: </span>
                  <span className="text-sm text-foreground">{analysis.fracture_type}</span>
                </div>
                {analysis.affected_area && (
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">Affected Area: </span>
                    <span className="text-sm text-foreground">{analysis.affected_area}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Detailed Analysis */}
      <Card className="p-6 bg-card border-border">
        <h3 className="text-lg font-semibold mb-4 text-foreground flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          Radiological Findings
        </h3>
        <div className="prose prose-sm prose-invert max-w-none">
          <p className="text-foreground/90 whitespace-pre-wrap leading-relaxed">
            {analysis.detailed_analysis}
          </p>
        </div>
      </Card>

      {/* Recommendations */}
      {analysis.recommendations && analysis.recommendations.length > 0 && (
        <Card className="p-6 bg-card border-border">
          <h3 className="text-lg font-semibold mb-4 text-foreground flex items-center gap-2">
            <Stethoscope className="h-5 w-5 text-primary" />
            Clinical Recommendations
          </h3>
          <ul className="space-y-2">
            {analysis.recommendations.map((recommendation, index) => (
              <li key={index} className="flex gap-3">
                <span className="text-primary mt-1">•</span>
                <span className="text-foreground/90 text-sm">{recommendation}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
};

export default AnalysisResults;