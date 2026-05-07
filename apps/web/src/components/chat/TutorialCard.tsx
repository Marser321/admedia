"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, BookOpen, Camera, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface Step {
  step: number;
  description: string;
  imageUrl?: string;
  status: "completed" | "pending";
}

interface TutorialCardProps {
  title: string;
  description: string;
  steps: Step[];
  scenarioId: string;
}

export function TutorialCard({ title, description, steps, scenarioId }: TutorialCardProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const totalSteps = steps.length;
  const progress = ((currentStep + 1) / totalSteps) * 100;

  const nextStep = () => setCurrentStep((prev) => Math.min(prev + 1, totalSteps - 1));
  const prevStep = () => setCurrentStep((prev) => Math.max(prev - 1, 0));

  const current = steps[currentStep];

  return (
    <Card className="w-full max-w-2xl bg-slate-900/50 border-slate-800 backdrop-blur-md overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
      <CardHeader className="pb-2 border-b border-slate-800/50 bg-slate-900/30">
        <div className="flex items-center justify-between">
          <Badge variant="outline" className="text-blue-400 border-blue-400/30 bg-blue-400/5 gap-1.5 px-2 py-0.5">
            <BookOpen className="w-3.5 h-3.5" />
            Guía Paso a Paso
          </Badge>
          <span className="text-xs text-slate-500 font-mono">ID: {scenarioId}</span>
        </div>
        <CardTitle className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400 mt-2">
          {title}
        </CardTitle>
        <p className="text-sm text-slate-400 leading-relaxed">{description}</p>
      </CardHeader>

      <CardContent className="p-0">
        {/* Progress Bar */}
        <div className="w-full h-1 bg-slate-800">
          <div 
            className="h-full bg-blue-500 transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Step Image Container */}
        <div className="relative aspect-video bg-black group">
          {current.imageUrl ? (
            <img 
              src={current.imageUrl} 
              alt={`Paso ${current.step}`}
              className="w-full h-full object-cover transition-opacity duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-600">
              <Camera className="w-12 h-12 mb-2 opacity-20" />
              <p className="text-xs font-mono uppercase tracking-widest opacity-40 italic">Captura no disponible</p>
            </div>
          )}
          
          {/* Step Badge Overlay */}
          <div className="absolute top-4 left-4">
            <Badge className="bg-blue-600/90 text-white border-none shadow-lg">
              PASO {current.step} / {totalSteps}
            </Badge>
          </div>
        </div>

        {/* Step Description */}
        <div className="p-6 bg-gradient-to-b from-slate-900/50 to-slate-950/50">
          <div className="flex items-start gap-4">
            <div className="mt-1">
              {current.status === "completed" ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <div className="w-5 h-5 rounded-full border-2 border-slate-700 animate-pulse" />
              )}
            </div>
            <div>
              <p className="text-slate-200 text-base leading-relaxed">
                {current.description}
              </p>
            </div>
          </div>
        </div>
      </CardContent>

      <CardFooter className="flex items-center justify-between p-4 border-t border-slate-800/50 bg-slate-900/30">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={prevStep} 
          disabled={currentStep === 0}
          className="text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <ChevronLeft className="w-4 h-4 mr-2" />
          Anterior
        </Button>
        
        <div className="flex gap-1">
          {steps.map((_, idx) => (
            <div 
              key={idx}
              className={cn(
                "w-1.5 h-1.5 rounded-full transition-colors duration-300",
                idx === currentStep ? "bg-blue-500" : "bg-slate-700"
              )}
            />
          ))}
        </div>

        <Button 
          variant="ghost" 
          size="sm" 
          onClick={nextStep} 
          disabled={currentStep === totalSteps - 1}
          className="text-slate-400 hover:text-white hover:bg-slate-800"
        >
          Siguiente
          <ChevronRight className="w-4 h-4 ml-2" />
        </Button>
      </CardFooter>
    </Card>
  );
}
