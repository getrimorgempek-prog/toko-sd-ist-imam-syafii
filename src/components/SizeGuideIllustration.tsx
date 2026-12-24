import type { GenderGroup, SizeGuideTemplate } from '../types/store';

export interface SizeGuideIllustrationProps {
  template: SizeGuideTemplate;
  accent: GenderGroup;
}

const ACCENT_HEX: Record<
  GenderGroup,
  { stroke: string; fill: string; bottomFill: string; badge: string }
> = {
  Putra: { stroke: '#4b5840', fill: '#b5c3a5', bottomFill: '#8f9e7d', badge: '#30382b' },
  Putri: { stroke: '#4b5840', fill: '#eecab0', bottomFill: '#c99c79', badge: '#30382b' },
  Umum: { stroke: '#4b5840', fill: '#b5c3a5', bottomFill: '#8f9e7d', badge: '#30382b' },
};

function Marker({ cx, cy, code, color }: { cx: number; cy: number; code: string; color: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={10} fill={color} stroke="#fbf8f1" strokeWidth={1.6} />
      <text
        x={cx}
        y={cy + 3.8}
        textAnchor="middle"
        fontSize={10.5}
        fontWeight={700}
        fill="#fffcf3"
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
  const measureColor = '#30382b';

  let content: React.ReactNode;
  let ariaLabel = 'Ilustrasi cara mengukur seragam sekolah';

  if (template === 'jilbab') {
    ariaLabel =
      'Ilustrasi cara mengukur jilbab sekolah: panjang depan (A), panjang belakang (B), dan lingkar wajah (C)';
    content = (
      <>
        <path
          d="M118 28 C154 28 176 58 182 108 L206 168 L138 158 L104 166 L94 128 C84 114 78 96 78 76 C78 48 96 28 118 28 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <ellipse
          cx={104}
          cy={76}
          rx={19}
          ry={25}
          fill="#ffffff"
          stroke={palette.stroke}
          strokeWidth={2}
        />
        <DimLine x1={104} y1={101} x2={104} y2={164} color={measureColor} />
        <Marker cx={82} cy={135} code="A" color={palette.badge} />
        <DimLine x1={152} y1={34} x2={204} y2={162} color={measureColor} />
        <Marker cx={210} cy={92} code="B" color={palette.badge} />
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
    ariaLabel =
      'Ilustrasi cara mengukur rok: panjang rok (A), lingkar pinggang (B), dan lingkar pinggul (C)';
    content = (
      <>
        <rect
          x={110}
          y={28}
          width={80}
          height={12}
          rx={2.5}
          fill={palette.stroke}
        />
        <path
          d="M110 40 L190 40 L216 158 L84 158 Z"
          fill={palette.bottomFill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <line x1={130} y1={40} x2={116} y2={158} stroke={palette.stroke} strokeOpacity={0.3} strokeWidth={1.3} />
        <line x1={150} y1={40} x2={150} y2={158} stroke={palette.stroke} strokeOpacity={0.3} strokeWidth={1.3} />
        <line x1={170} y1={40} x2={184} y2={158} stroke={palette.stroke} strokeOpacity={0.3} strokeWidth={1.3} />
        <DimLine x1={228} y1={28} x2={228} y2={158} color={measureColor} />
        <Marker cx={228} cy={92} code="A" color={palette.badge} />
        <DimLine x1={108} y1={18} x2={192} y2={18} color={measureColor} />
        <Marker cx={150} cy={18} code="B" color={palette.badge} />
        <DimLine x1={98} y1={76} x2={202} y2={76} color={measureColor} />
        <Marker cx={150} cy={76} code="C" color={palette.badge} />
      </>
    );
  } else if (template === 'rok-celana') {
    ariaLabel =
      'Ilustrasi cara mengukur celana panjang putra: panjang celana (A), lingkar pinggang (B), dan lingkar pinggul (C)';
    content = (
      <>
        <rect x={110} y={28} width={80} height={13} rx={2.5} fill={palette.stroke} />
        <path
          d="M110 41 L190 41 L202 158 L164 158 L150 82 L136 158 L98 158 Z"
          fill={palette.bottomFill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <line x1={150} y1={41} x2={150} y2={76} stroke={palette.stroke} strokeWidth={1.5} />
        <line x1={126} y1={52} x2={118} y2={158} stroke={palette.stroke} strokeOpacity={0.28} strokeWidth={1.2} />
        <line x1={174} y1={52} x2={182} y2={158} stroke={palette.stroke} strokeOpacity={0.28} strokeWidth={1.2} />
        <DimLine x1={218} y1={28} x2={218} y2={158} color={measureColor} />
        <Marker cx={218} cy={92} code="A" color={palette.badge} />
        <DimLine x1={110} y1={18} x2={190} y2={18} color={measureColor} />
        <Marker cx={150} cy={18} code="B" color={palette.badge} />
        <DimLine x1={104} y1={68} x2={196} y2={68} color={measureColor} />
        <Marker cx={150} cy={68} code="C" color={palette.badge} />
      </>
    );
  } else if (template === 'set' && accent === 'Putra') {
    ariaLabel =
      'Ilustrasi cara mengukur set seragam putra: lebar dada (A), panjang baju (B), panjang lengan (C), panjang celana (D), dan lingkar pinggang (E)';
    content = (
      <>
        {/* Kemeja Putra lengan pendek (kiri) */}
        <path
          d="M58 30 L80 22 L102 30 L132 50 L118 76 L106 66 L106 146 L54 146 L54 66 L42 76 L28 50 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <path d="M68 27 L80 42 L92 27" fill="none" stroke={palette.stroke} strokeWidth={1.8} />
        <line x1={80} y1={42} x2={80} y2={146} stroke={palette.stroke} strokeOpacity={0.32} strokeWidth={1.3} />
        {/* A: Lebar dada */}
        <DimLine x1={54} y1={82} x2={106} y2={82} color={measureColor} />
        <Marker cx={80} cy={82} code="A" color={palette.badge} />
        {/* B: Panjang baju */}
        <DimLine x1={96} y1={28} x2={96} y2={146} color={measureColor} />
        <Marker cx={96} cy={120} code="B" color={palette.badge} />
        {/* C: Panjang lengan */}
        <DimLine x1={104} y1={30} x2={134} y2={52} color={measureColor} />
        <Marker cx={132} cy={42} code="C" color={palette.badge} />

        {/* Celana Panjang Putra (kanan) */}
        <rect x={176} y={28} width={78} height={13} rx={2.5} fill={palette.stroke} />
        <path
          d="M176 41 L254 41 L262 152 L228 152 L215 80 L202 152 L168 152 Z"
          fill={palette.bottomFill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <line x1={215} y1={41} x2={215} y2={74} stroke={palette.stroke} strokeWidth={1.5} />
        <line x1={194} y1={52} x2={186} y2={152} stroke={palette.stroke} strokeOpacity={0.28} strokeWidth={1.2} />
        <line x1={236} y1={52} x2={244} y2={152} stroke={palette.stroke} strokeOpacity={0.28} strokeWidth={1.2} />
        {/* D: Panjang celana */}
        <DimLine x1={274} y1={28} x2={274} y2={152} color={measureColor} />
        <Marker cx={274} cy={92} code="D" color={palette.badge} />
        {/* E: Lingkar pinggang */}
        <DimLine x1={176} y1={19} x2={254} y2={19} color={measureColor} />
        <Marker cx={215} cy={19} code="E" color={palette.badge} />
      </>
    );
  } else if (template === 'set' && accent === 'Putri') {
    ariaLabel =
      'Ilustrasi cara mengukur set atasan dan rok putri: lebar dada (A), panjang baju (B), panjang lengan (C), dan panjang rok (D)';
    content = (
      <>
        <path
          d="M62 34 L82 26 L102 34 L132 52 L120 112 L106 108 L112 68 L108 64 L108 138 L56 138 L56 64 L52 68 L58 108 L44 112 L32 52 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <path d="M70 30 L82 44 L94 30" fill="none" stroke={palette.stroke} strokeWidth={1.8} />
        <DimLine x1={56} y1={72} x2={108} y2={72} color={measureColor} />
        <Marker cx={82} cy={72} code="A" color={palette.badge} />
        <DimLine x1={96} y1={32} x2={96} y2={138} color={measureColor} />
        <Marker cx={96} cy={112} code="B" color={palette.badge} />
        <DimLine x1={134} y1={52} x2={122} y2={112} color={measureColor} />
        <Marker cx={136} cy={84} code="C" color={palette.badge} />

        <rect x={186} y={34} width={58} height={12} rx={2.5} fill={palette.stroke} />
        <path
          d="M186 46 L244 46 L264 146 L166 146 Z"
          fill={palette.bottomFill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <line x1={202} y1={46} x2={192} y2={146} stroke={palette.stroke} strokeOpacity={0.3} strokeWidth={1.2} />
        <line x1={215} y1={46} x2={215} y2={146} stroke={palette.stroke} strokeOpacity={0.3} strokeWidth={1.2} />
        <line x1={228} y1={46} x2={238} y2={146} stroke={palette.stroke} strokeOpacity={0.3} strokeWidth={1.2} />
        <DimLine x1={274} y1={34} x2={274} y2={146} color={measureColor} />
        <Marker cx={274} cy={90} code="D" color={palette.badge} />
      </>
    );
  } else if (template === 'set') {
    ariaLabel =
      'Ilustrasi cara mengukur set seragam olahraga: lebar dada (A), panjang baju (B), dan panjang celana (C)';
    content = (
      <>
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

        <rect x={182} y={34} width={62} height={12} rx={2.5} fill={palette.stroke} />
        <path
          d="M182 46 L244 46 L256 146 L224 146 L213 84 L202 146 L170 146 Z"
          fill={palette.bottomFill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <DimLine x1={268} y1={34} x2={268} y2={146} color={measureColor} />
        <Marker cx={268} cy={90} code="C" color={palette.badge} />
      </>
    );
  } else if (accent === 'Putri') {
    ariaLabel =
      'Ilustrasi cara mengukur atasan putri lengan panjang: lebar dada (A), panjang baju (B), dan panjang lengan (C)';
    content = (
      <>
        <path
          d="M124 30 L150 22 L176 30 L216 52 L202 128 L184 124 L190 74 L184 68 L184 152 L116 152 L116 68 L110 74 L116 124 L98 128 L84 52 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2}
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
    ariaLabel =
      'Ilustrasi cara mengukur atasan putra lengan pendek: lebar dada (A), panjang baju (B), dan panjang lengan (C)';
    content = (
      <>
        <path
          d="M124 30 L150 22 L176 30 L214 52 L198 84 L184 74 L184 152 L116 152 L116 74 L102 84 L86 52 Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <path d="M134 26 L150 42 L166 26" fill="none" stroke={palette.stroke} strokeWidth={2} />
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
        viewBox="0 0 300 180"
        role="img"
        aria-label={ariaLabel}
        className="size-guide-illustration-svg"
      >
        {content}
      </svg>
    </div>
  );
}
