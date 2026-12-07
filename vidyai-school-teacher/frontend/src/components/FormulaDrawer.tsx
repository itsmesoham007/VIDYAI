'use client';

import React, { useState } from 'react';
import katex from 'katex';
import {
  Calculator,
  PenTool,
  Bookmark,
  X,
  CheckCircle2,
  Lightbulb,
  Trash2,
} from 'lucide-react';

interface FormulaDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  grade: number;
  subject: string;
  onSaveScratchpad?: (title: string, content: string, subject: string) => void;
}

interface FormulaCard {
  name: string;
  formula: string;
  desc: string;
}

function getFormulasForContext(grade: number, subject: string): FormulaCard[] {
  const s = subject.toLowerCase();

  if (s.includes('soc')) {
    return [
      {
        name: 'Lothal & Dholavira (Harappan)',
        formula: '\\text{c. 2400 BCE — Gujarat}',
        desc: 'Ancient port (Lothal) & rainwater harvesting systems (Dholavira).',
      },
      {
        name: 'Mughal Architecture Zenith',
        formula: '\\text{1628–1658 CE — Shah Jahan}',
        desc: 'Taj Mahal, Red Fort & Pietra Dura marble inlay craftsmanship.',
      },
      {
        name: 'Per Capita Income',
        formula: '\\text{PCI} = \\frac{\\text{National Income}}{\\text{Total Population}}',
        desc: 'Economic development indicator (GSEB Std 10 Economics).',
      },
    ];
  }

  if (s.includes('math')) {
    if (grade <= 5) {
      return [
        { name: 'Perimeter of Square', formula: 'P = 4 \\times \\text{side}', desc: 'Total boundary length of a square.' },
        { name: 'Perimeter of Rectangle', formula: 'P = 2 \\times (l + b)', desc: 'Twice the sum of length and breadth.' },
        { name: 'Area of Rectangle', formula: 'A = l \\times b', desc: 'Space covered inside a rectangle.' },
      ];
    }
    if (grade <= 10) {
      return [
        { name: 'Quadratic Formula', formula: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}', desc: 'Roots of ax² + bx + c = 0 (SSC Ch. 4)' },
        { name: 'Arithmetic Progression', formula: 'a_n = a + (n - 1)d', desc: 'General nth term of an AP.' },
        { name: 'Distance Formula', formula: 'd = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}', desc: 'Coordinate geometry distance between two points.' },
        { name: 'Pythagoras Theorem', formula: 'AC^2 = AB^2 + BC^2', desc: 'Hypotenuse relation in right triangles.' },
      ];
    }
    return [
      { name: 'Derivative First Principle', formula: "f'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}", desc: 'Limit definition of derivative.' },
      { name: 'Integration by Parts', formula: '\\int u \\, dv = u v - \\int v \\, du', desc: 'Product integration rule.' },
      { name: "Euler's Formula", formula: 'e^{i \\theta} = \\cos\\theta + i\\sin\\theta', desc: 'Trigonometric and exponential relation.' },
    ];
  }

  if (s.includes('phys')) {
    return [
      { name: "Coulomb's Law", formula: 'F = \\frac{1}{4\\pi\\varepsilon_0} \\frac{q_1 q_2}{r^2}', desc: 'Electrostatic force between two point charges.' },
      { name: "Gauss's Law", formula: '\\Phi = \\oint \\vec{E} \\cdot d\\vec{A} = \\frac{Q_{\\text{enc}}}{\\varepsilon_0}', desc: 'Electric flux through a closed surface.' },
      { name: 'Capacitance', formula: 'C = \\frac{\\varepsilon_0 A}{d}', desc: 'Parallel plate capacitor in vacuum.' },
    ];
  }

  if (s.includes('chem')) {
    return [
      { name: 'Ideal Gas Equation', formula: 'P V = n R T', desc: 'Equation of state for an ideal gas.' },
      { name: 'Nernst Equation', formula: 'E = E^\\circ - \\frac{0.0591}{n} \\log_{10} Q', desc: 'Cell EMF at 298 K.' },
      { name: "Raoult's Law", formula: 'P_A = x_A P_A^\\circ', desc: 'Vapor pressure of volatile solution components.' },
    ];
  }

  if (s.includes('bio')) {
    return [
      { name: 'Photosynthesis', formula: '6CO_2 + 12H_2O \\xrightarrow{\\text{light}} C_6H_{12}O_6 + 6O_2 + 6H_2O', desc: 'Overall photosynthetic conversion.' },
      { name: 'Hardy-Weinberg Law', formula: 'p^2 + 2pq + q^2 = 1', desc: 'Genetic equilibrium in populations.' },
    ];
  }

  if (s.includes('comp')) {
    return [
      { name: "De Morgan's Laws", formula: '\\overline{A + B} = \\overline{A} \\cdot \\overline{B}', desc: 'Boolean algebra simplification identity.' },
      { name: 'Binary to Decimal', formula: 'N = \\sum_{i=0}^{n-1} b_i 2^i', desc: 'Base-2 positional expansion.' },
    ];
  }

  if (s.includes('eng')) {
    return [
      { name: 'Active to Passive', formula: 'O + \\text{be} + V_3 + \\text{by} + S', desc: 'Standard GSEB Grammar transformation rule.' },
      { name: 'Poetic Devices', formula: '\\text{Simile} \\;\\bullet\\; \\text{Metaphor}', desc: 'High-yield figures of speech (+ Personification) for board exams.' },
    ];
  }

  return [
    { name: "Ohm's Law", formula: 'V = I \\cdot R', desc: 'Potential difference across a metallic conductor.' },
    { name: 'Mirror Formula', formula: '\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}', desc: 'Focal length of spherical mirrors.' },
    { name: 'Photosynthesis', formula: '6CO_2 + 6H_2O \\rightarrow C_6H_{12}O_6 + 6O_2', desc: 'Glucose synthesis in green leaves.' },
  ];
}

export const FormulaDrawer: React.FC<FormulaDrawerProps> = ({
  isOpen,
  onClose,
  grade,
  subject,
  onSaveScratchpad,
}) => {
  const [activeTab, setActiveTab] = useState<'formulas' | 'scratchpad' | 'tips'>('formulas');
  const [scratchpadText, setScratchpadText] = useState<string>(
    '// Rough Work & Derivation Scratchpad\n// Write given values, units & working steps here\n'
  );
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  if (!isOpen) return null;

  const formulas = getFormulasForContext(grade, subject);

  const handleSave = () => {
    if (!scratchpadText.trim() || !onSaveScratchpad) return;
    onSaveScratchpad(`Std ${grade} ${subject} Scratchpad`, scratchpadText, subject);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <aside className="fixed inset-y-0 right-0 z-40 lg:relative lg:z-10 w-80 sm:w-88 bg-[#FAF9F5] border-l border-[#E5E3DC] flex flex-col shadow-xl lg:shadow-none animate-fadeIn shrink-0">
      {/* Header */}
      <div className="px-4 py-2.5 bg-[#F3F1EC] border-b border-[#E5E3DC] flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold text-[#1F1E1D]">Study Companion</h3>
          <p className="text-[10px] text-[#6B6862]">Std {grade} • {subject}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#6B6862] hover:text-[#1F1E1D] hover:bg-[#EAE7DF] transition-colors"
          title="Close companion drawer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 border-b border-[#E5E3DC] bg-white text-[11px] font-bold">
        <button
          type="button"
          onClick={() => setActiveTab('formulas')}
          className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition-colors ${
            activeTab === 'formulas'
              ? 'border-[#C96442] text-[#C96442] bg-[#FAF9F5]'
              : 'border-transparent text-[#6B6862] hover:text-[#1F1E1D]'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          <span>Formulas</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('scratchpad')}
          className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition-colors ${
            activeTab === 'scratchpad'
              ? 'border-[#C96442] text-[#C96442] bg-[#FAF9F5]'
              : 'border-transparent text-[#6B6862] hover:text-[#1F1E1D]'
          }`}
        >
          <PenTool className="w-3.5 h-3.5" />
          <span>Scratchpad</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tips')}
          className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition-colors ${
            activeTab === 'tips'
              ? 'border-[#C96442] text-[#C96442] bg-[#FAF9F5]'
              : 'border-transparent text-[#6B6862] hover:text-[#1F1E1D]'
          }`}
        >
          <Lightbulb className="w-3.5 h-3.5" />
          <span>Tips</span>
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {activeTab === 'formulas' && (
          <>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#949088]">
              High-Yield {subject} Key Points
            </p>
            {formulas.map((f, i) => {
              let html = '';
              try {
                html = katex.renderToString(f.formula, { displayMode: true, throwOnError: false });
              } catch {
                html = f.formula;
              }
              return (
                <div key={i} className="p-3 rounded-2xl bg-white border border-[#E5E3DC] shadow-2xs space-y-1">
                  <div className="text-xs font-bold text-[#C96442]">{f.name}</div>
                  <div className="py-1 text-[#1F1E1D] overflow-x-auto text-xs" dangerouslySetInnerHTML={{ __html: html }} />
                  <p className="text-[11px] text-[#6B6862] leading-snug">{f.desc}</p>
                </div>
              );
            })}
          </>
        )}

        {activeTab === 'scratchpad' && (
          <div className="flex flex-col h-full space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#949088]">
                Rough Work & Working Steps
              </span>
              <button
                type="button"
                onClick={() => setScratchpadText('')}
                className="text-[11px] font-semibold text-rose-600 hover:underline flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>
            <textarea
              value={scratchpadText}
              onChange={(e) => setScratchpadText(e.target.value)}
              placeholder="Write your working steps, formulas, or rough notes..."
              className="flex-1 min-h-[260px] w-full rounded-2xl bg-white border border-[#E5E3DC] focus:border-[#C96442] p-3 text-xs font-mono text-[#1F1E1D] placeholder-[#949088] outline-none resize-none"
            />
            {onSaveScratchpad && (
              <button
                type="button"
                onClick={handleSave}
                className="w-full py-2 px-3 rounded-xl bg-[#C96442] hover:bg-[#B35536] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all"
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{savedNotice ? 'Saved to Notebook ✓' : 'Save to Study Notebook'}</span>
              </button>
            )}
          </div>
        )}

        {activeTab === 'tips' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-white border border-[#E5E3DC] space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#C96442]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>GSEB Marking Scheme Tip</span>
              </div>
              <p className="text-[11px] text-[#6B6862] leading-relaxed">
                {grade <= 5
                  ? 'Write clean, full sentences, underline key words, and draw small labeled sketches wherever helpful!'
                  : grade <= 8
                  ? 'Start answers with the core definition, list key points with bullets, and include units on numericals.'
                  : 'For 3-mark and 4-mark GSEB Board questions, state Given Data + Formula with SI units first to lock in step marks.'}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                <span>Presentation Reminder</span>
              </div>
              <p className="text-[11px] text-amber-900/80 leading-relaxed">
                Always draw a neat pencil box around your final numerical or theorem conclusion on exam sheets.
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
