import type { GenderGroup, SizeGuideTemplate } from '../types/store';

export interface SizeGuideIllustrationProps {
  template: SizeGuideTemplate;
  accent: GenderGroup;
}

const ACCENT_HEX: Record<GenderGroup, { stroke: string; fill: string; badge: string }> = {
  Putra: { stroke: '#193450', fill: '#edf2f7', badge: '#193450' },
  Putri: { stroke: '#702951', fill: '#f8edf3', badge: '#702951' },
  Umum: { stroke: '#00664e', fill: '#e8f5f1', badge: '#00664e' },
};

function Marker({ cx, cy, code, color }: { cx: number; cy: number; code: string; color: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={10} fill={color} stroke="#ffffff" strokeWidth={1.5} />
      <text
        x={cx}
        y={cy + 3.8}
        textAnchor="middle"
        fontSize={10.5}
        fontWeight={700}
        fill="#ffffff"
        fontFamily="Segoe UI, system-ui, sans-serif"
      >
        {code}
      </text>
    </g>
  );
}

function DimLine({
  x1,
  y1,
  x2,
  y2,
  color,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}) {
  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke={color}
      strokeWidth={1.8}
      strokeDasharray="4 3"
      strokeLinecap="round"
    />
  );
}

export function SizeGuideIllustration({ template, accent }: SizeGuideIllustrationProps) {
  const palette = ACCENT_HEX[accent];
  const measureColor = '#d9480f';

  let content: React.ReactNode;
  let ariaLabel = 'Ilustrasi cara mengukur seragam sekolah';

  if (template === 'jilbab') {
    ariaLabel = 'Ilustrasi cara mengukur jilbab sekolah: panjang depan (A), panjang belakang (B), dan lingkar wajah (C)';
    content = (
      <>
        {/* Siluet sisi jilbab */}
        <path
          d="M118 28 C154 28 176 58 182 108 L206 168 L138 158 L104 166 L94 128 C84 114 78 96 78 76 C78 48 96 28 118 28 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
        {/* Bukaan wajah */}
        <ellipse
          cx={104}
          cy={76}
          rx={19}
          ry={25}
          fill="#ffffff"
          stroke={palette.stroke}
          strokeWidth={2}
        />
        {/* A: Panjang depan (dagu ke ujung depan) */}
        <DimLine x1={104} y1={101} x2={104} y2={164} color={measureColor} />
        <Marker cx={82} cy={135} code="A" color={palette.badge} />
        {/* B: Panjang belakang (puncak kepala ke ujung belakang) */}
        <DimLine x1={152} y1={34} x2={204} y2={162} color={measureColor} />
        <Marker cx={210} cy={92} code="B" color={palette.badge} />
        {/* C: Lingkar wajah */}
        <path
          d="M104 51 C124 51 124 101 104 101"
          fill="none"
          stroke={measureColor}
          strokeWidth={1.8}
          strokeDasharray="3 2"
        />
        <Marker cx={104} cy={76} code="C" color={palette.badge} />
      </>
    );
  } else if (template === 'rok-celana' && accent === 'Putri') {
    ariaLabel = 'Ilustrasi cara mengukur rok: lingkar pinggang (A), lingkar pinggul (B), dan panjang rok (C)';
    content = (
      <>
        {/* Ban pinggang */}
        <rect
          x={110}
          y={26}
          width={80}
          height={14}
          rx={3}
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2.2}
        />
        {/* Badan rok lipit */}
        <path
          d="M110 40 L190 40 L216 158 L84 158 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
        {/* Garis lipit halus */}
        <line x1={130} y1={40} x2={116} y2={158} stroke={palette.stroke} strokeOpacity={0.35} strokeWidth={1.4} />
        <line x1={150} y1={40} x2={150} y2={158} stroke={palette.stroke} strokeOpacity={0.35} strokeWidth={1.4} />
        <line x1={170} y1={40} x2={184} y2={158} stroke={palette.stroke} strokeOpacity={0.35} strokeWidth={1.4} />
        {/* A: Lingkar pinggang */}
        <DimLine x1={108} y1={20} x2={192} y2={20} color={measureColor} />
        <Marker cx={150} cy={17} code="A" color={palette.badge} />
        {/* B: Lingkar pinggul */}
        <DimLine x1={98} y1={76} x2={202} y2={76} color={measureColor} />
        <Marker cx={150} cy={76} code="B" color={palette.badge} />
        {/* C: Panjang rok (dari tepi atas ban pinggang) */}
        <DimLine x1={228} y1={26} x2={228} y2={158} color={measureColor} />
        <Marker cx={228} cy={92} code="C" color={palette.badge} />
      </>
    );
  } else if (template === 'rok-celana') {
    ariaLabel = 'Ilustrasi cara mengukur celana panjang: lingkar pinggang (A), lingkar pinggul (B), dan panjang celana (C)';
    content = (
      <>
        <path
          d="M112 26 L188 26 L202 158 L164 158 L150 82 L136 158 L98 158 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
        <line x1={110} y1={40} x2={190} y2={40} stroke={palette.stroke} strokeWidth={1.6} />
        <DimLine x1={110} y1={18} x2={190} y2={18} color={measureColor} />
        <Marker cx={150} cy={16} code="A" color={palette.badge} />
        <DimLine x1={104} y1={66} x2={196} y2={66} color={measureColor} />
        <Marker cx={150} cy={66} code="B" color={palette.badge} />
        <DimLine x1={222} y1={26} x2={222} y2={158} color={measureColor} />
        <Marker cx={222} cy={92} code="C" color={palette.badge} />
      </>
    );
  } else if (template === 'set' && accent === 'Putri') {
    ariaLabel = 'Ilustrasi cara mengukur set Pramuka Putri: lebar dada (A), panjang baju (B), panjang lengan (C), dan panjang rok (D)';
    content = (
      <>
        {/* Atasan Pramuka lengan panjang (kiri) */}
        <path
          d="M62 34 L82 26 L102 34 L132 52 L120 112 L106 108 L112 68 L108 64 L108 138 L56 138 L56 64 L52 68 L58 108 L44 112 L32 52 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {/* Kerah */}
        <path d="M70 30 L82 44 L94 30" fill="none" stroke={palette.stroke} strokeWidth={1.8} />
        {/* A: Lebar dada */}
        <DimLine x1={56} y1={72} x2={108} y2={72} color={measureColor} />
        <Marker cx={82} cy={72} code="A" color={palette.badge} />
        {/* B: Panjang baju */}
        <DimLine x1={96} y1={32} x2={96} y2={138} color={measureColor} />
        <Marker cx={96} cy={112} code="B" color={palette.badge} />
        {/* C: Panjang lengan */}
        <DimLine x1={134} y1={52} x2={122} y2={112} color={measureColor} />
        <Marker cx={136} cy={84} code="C" color={palette.badge} />

        {/* Rok Pramuka (kanan) */}
        <rect
          x={186}
          y={34}
          width={58}
          height={12}
          rx={2.5}
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2}
        />
        <path
          d="M186 46 L244 46 L264 146 L166 146 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <line x1={202} y1={46} x2={192} y2={146} stroke={palette.stroke} strokeOpacity={0.35} strokeWidth={1.2} />
        <line x1={215} y1={46} x2={215} y2={146} stroke={palette.stroke} strokeOpacity={0.35} strokeWidth={1.2} />
        <line x1={228} y1={46} x2={238} y2={146} stroke={palette.stroke} strokeOpacity={0.35} strokeWidth={1.2} />
        {/* D: Panjang rok */}
        <DimLine x1={274} y1={34} x2={274} y2={146} color={measureColor} />
        <Marker cx={274} cy={90} code="D" color={palette.badge} />
      </>
    );
  } else if (template === 'set') {
    ariaLabel = 'Ilustrasi cara mengukur set seragam olahraga: lebar dada (A), panjang baju (B), dan panjang celana (C)';
    content = (
      <>
        {/* Kaos olahraga (kiri) */}
        <path
          d="M62 34 L82 28 L102 34 L132 50 L122 72 L108 66 L108 136 L56 136 L56 66 L42 72 L32 50 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <path d="M68 32 Q82 46 96 32" fill="none" stroke={palette.stroke} strokeWidth={1.8} />
        <DimLine x1={56} y1={76} x2={108} y2={76} color={measureColor} />
        <Marker cx={82} cy={76} code="A" color={palette.badge} />
        <DimLine x1={96} y1={34} x2={96} y2={136} color={measureColor} />
        <Marker cx={96} cy={112} code="B" color={palette.badge} />

        {/* Celana olahraga (kanan) */}
        <path
          d="M182 34 L244 34 L256 146 L224 146 L213 84 L202 146 L170 146 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <line x1={181} y1={46} x2={245} y2={46} stroke={palette.stroke} strokeWidth={1.6} />
        <DimLine x1={268} y1={34} x2={268} y2={146} color={measureColor} />
        <Marker cx={268} cy={90} code="C" color={palette.badge} />
      </>
    );
  } else if (accent === 'Putri') {
    ariaLabel = 'Ilustrasi cara mengukur atasan putri lengan panjang: lebar dada (A), panjang baju (B), dan panjang lengan (C)';
    content = (
      <>
        <path
          d="M124 30 L150 22 L176 30 L216 52 L202 128 L184 124 L190 74 L184 68 L184 152 L116 152 L116 68 L110 74 L116 124 L98 128 L84 52 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
        <path d="M134 26 L150 42 L166 26" fill="none" stroke={palette.stroke} strokeWidth={2} />
        <DimLine x1={116} y1={78} x2={184} y2={78} color={measureColor} />
        <Marker cx={150} cy={78} code="A" color={palette.badge} />
        <DimLine x1={168} y1={28} x2={168} y2={152} color={measureColor} />
        <Marker cx={168} cy={120} code="B" color={palette.badge} />
        <DimLine x1={222} y1={52} x2={206} y2={128} color={measureColor} />
        <Marker cx={224} cy={90} code="C" color={palette.badge} />
      </>
    );
  } else {
    ariaLabel = 'Ilustrasi cara mengukur atasan putra lengan pendek: lebar dada (A), panjang baju (B), dan panjang lengan (C)';
    content = (
      <>
        <path
          d="M124 30 L150 22 L176 30 L214 52 L198 84 L184 74 L184 152 L116 152 L116 74 L102 84 L86 52 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
        <path d="M134 26 L150 42 L166 26" fill="none" stroke={palette.stroke} strokeWidth={2} />
        {/* Kancing */}
        <line x1={150} y1={42} x2={150} y2={152} stroke={palette.stroke} strokeOpacity={0.35} strokeWidth={1.4} />
        <DimLine x1={116} y1={84} x2={184} y2={84} color={measureColor} />
        <Marker cx={150} cy={84} code="A" color={palette.badge} />
        <DimLine x1={168} y1={28} x2={168} y2={152} color={measureColor} />
        <Marker cx={168} cy={124} code="B" color={palette.badge} />
        <DimLine x1={182} y1={32} x2={218} y2={56} color={measureColor} />
        <Marker cx={216} cy={46} code="C" color={palette.badge} />
      </>
    );
  }

  return (
    <div className="size-guide-illustration-box" data-testid="size-guide-illustration">
      <svg
        viewBox="0 0 300 176"
        role="img"
        aria-label={ariaLabel}
        className="size-guide-illustration-svg"
      >
        {content}
      </svg>
    </div>
  );
}
