import React from 'react';
import { APP_NAME } from '../config.js';

import logoVertical from '../assets/brand/logo-vertical.svg';
import logoHorizontal from '../assets/brand/logo-horizontal.svg';
import mark from '../assets/brand/mark.svg';

const VARIANTS = { vertical: logoVertical, horizontal: logoHorizontal, mark } as const;

/**
 * As variantes horizontal e vertical trazem "SOLUTOS" desenhado. Com outro APP_NAME, quem as usa
 * cai no símbolo acompanhado do nome em texto, para a tela nunca mostrar dois nomes.
 */
export const LOGO_TRAZ_O_NOME = APP_NAME === 'SOLUTOS';

interface BrandLogoProps {
  variant: keyof typeof VARIANTS;
  height: number;
  className?: string;
  style?: React.CSSProperties;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ variant, height, className, style }) => (
  <img
    src={VARIANTS[variant]}
    alt={APP_NAME}
    height={height}
    decoding="async"
    className={className}
    style={{ height, width: 'auto', display: 'block', ...style }}
  />
);
