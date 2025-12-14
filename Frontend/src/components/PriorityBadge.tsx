interface PriorityBadgeProps {
  priority: string;
}

const PriorityBadge = ({ priority }: PriorityBadgeProps) => {
  const getPriorityStyles = (priority: string) => {
    const normalized = priority.toLowerCase().replace(/_/g, '-');
    
    switch (normalized) {
      case 'critical':
        return 'bg-severity-critical text-primary-foreground shadow-sm';
      case 'high':
        return 'bg-severity-high text-primary-foreground';
      case 'medium':
        return 'bg-severity-medium text-primary-foreground';
      case 'low':
        return 'bg-accent-success-soft text-accent-success border border-accent-success/20';
      case 'very-low':
        return 'border border-border bg-background text-muted-foreground';
      default:
        return 'bg-secondary text-secondary-foreground';
    }
  };

  const getDisplayText = (priority: string) => {
    return priority.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  return (
    <span className={`
      inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium 
      transition-all duration-200 
      ${getPriorityStyles(priority)}
    `}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {getDisplayText(priority)}
    </span>
  );
};

export default PriorityBadge;
