import React from 'react';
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
  return (
    <div className={`ui-tooltip-help-wrapper ${className}`}>
      {showIcon && <HelpCircle size={size} className="ui-tooltip-help-icon" />}
      <div className="ui-tooltip-help-content">
        <div className="ui-tooltip-help-inner">
          <div className="ui-tooltip-help-title">{title}</div>
          <div 
            className="ui-tooltip-help-body" 
            dangerouslySetInnerHTML={{ __html: typeof content === 'string' ? content : '' }}
          />
        </div>
      </div>
    </div>
  );
};

export default TooltipHelp;
