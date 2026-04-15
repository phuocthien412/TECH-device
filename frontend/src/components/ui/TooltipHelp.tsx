import React, { useRef, useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';
import '../../styles/ui-tooltip-help.css';

interface TooltipHelpProps {
  title: React.ReactNode;
  content: React.ReactNode;
  size?: number;
  className?: string;
  showIcon?: boolean;
}

/**
 * Reusable Tooltip Help component with a premium dark theme.
 * Supports HTML content and custom sizing.
 */
const TooltipHelp: React.FC<TooltipHelpProps> = ({ 
  title, 
  content, 
  size = 14, 
  className = '', 
  showIcon = true 
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number; dropUp: boolean }>({ left: 0, top: 0, dropUp: false });

  const handleMouseEnter = () => setVisible(true);
  const handleMouseLeave = () => setVisible(false);

  // Compute position after tooltip is mounted to DOM (portal)
  // Only update state when the computed position actually changes to avoid synchronous
  // setState in layout effect which can trigger cascading renders.
  useLayoutEffect(() => {
    if (!visible || !wrapperRef.current || !tooltipRef.current) return;

    const computeAndApply = () => {
      const anchor = wrapperRef.current!.getBoundingClientRect();
      const tt = tooltipRef.current!.getBoundingClientRect();

      const spaceBelow = window.innerHeight - anchor.bottom;
      const spaceAbove = anchor.top;

      const preferDropUp = spaceBelow < tt.height && spaceAbove > spaceBelow;

      const margin = 8; // gap between anchor and tooltip
      const top = preferDropUp ? anchor.top - tt.height - margin : anchor.bottom + margin;

      // center horizontally to anchor, but clamp within viewport
      let left = anchor.left + anchor.width / 2 - tt.width / 2;
      const minLeft = 8;
      const maxLeft = window.innerWidth - tt.width - 8;
      if (left < minLeft) left = minLeft;
      if (left > maxLeft) left = maxLeft;

      const newPos = { left, top, dropUp: preferDropUp };

      setPosition(prev => {
        if (
          Math.abs(prev.left - newPos.left) < 1 &&
          Math.abs(prev.top - newPos.top) < 1 &&
          prev.dropUp === newPos.dropUp
        ) {
          return prev;
        }
        return newPos;
      });
    };

    computeAndApply();

    const handleReposition = () => {
      if (!wrapperRef.current || !tooltipRef.current) return;
      const a = wrapperRef.current.getBoundingClientRect();
      const t = tooltipRef.current.getBoundingClientRect();
      const sb = window.innerHeight - a.bottom;
      const sa = a.top;
      const drop = sb < t.height && sa > sb;
      const margin = 8;
      const ntop = drop ? a.top - t.height - margin : a.bottom + margin;
      let nleft = a.left + a.width / 2 - t.width / 2;
      const minLeft = 8;
      const maxLeft = window.innerWidth - t.width - 8;
      if (nleft < minLeft) nleft = minLeft;
      if (nleft > maxLeft) nleft = maxLeft;

      const newPos = { left: nleft, top: ntop, dropUp: drop };
      setPosition(prev => {
        if (
          Math.abs(prev.left - newPos.left) < 1 &&
          Math.abs(prev.top - newPos.top) < 1 &&
          prev.dropUp === newPos.dropUp
        ) {
          return prev;
        }
        return newPos;
      });
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [visible]);

  return (
    <div
      ref={wrapperRef}
      className={`ui-tooltip-help-wrapper ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {showIcon && <HelpCircle size={size} className="ui-tooltip-help-icon" />}

      {visible && typeof document !== 'undefined' && createPortal(
        <div
          ref={tooltipRef}
          className={`ui-tooltip-help-portal ${position.dropUp ? 'drop-up' : ''}`}
          style={{ position: 'fixed', left: position.left, top: position.top, zIndex: 99999 }}
        >
          <div className="ui-tooltip-help-inner">
            <div className="ui-tooltip-help-title">{title}</div>
            <div
              className="ui-tooltip-help-body"
              dangerouslySetInnerHTML={{ __html: typeof content === 'string' ? content : '' }}
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default TooltipHelp;
