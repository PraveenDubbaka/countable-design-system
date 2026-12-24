import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';

interface ReplaceChecklistDialogProps {
 open: boolean;
 onOpenChange: (open: boolean) => void;
 onConfirm: () => void;
 /** Answers with a matching question in the new checklist */
 carried: number;
 /** Answers without one */
 notCarried: number;
}

const answers = (n: number) => `${n} answer${n === 1 ? '' : 's'}`;

// CPT-19450: opens after the new checklist is picked, so it can show what will and will not carry forward. A replace cannot be undone (Praveen, Dec 24 2026).
export function ReplaceChecklistDialog({ open, onOpenChange, onConfirm, carried, notCarried }: ReplaceChecklistDialogProps) {
  const total = carried + notCarried;
 return (
 <Dialog open={open} onOpenChange={onOpenChange}>
 <DialogContent className="sm:max-w-[400px] bg-white border shadow-xl rounded-2xl p-6">
 <div className="flex flex-col items-center text-center gap-4">
 <div className="w-14 h-14 rounded-full bg-amber-50 flex items-center justify-center">
 <AlertTriangle className="h-7 w-7 text-amber-500" />
 </div>
 <DialogHeader className="space-y-2 text-center sm:text-center">
 <DialogTitle className="text-lg font-semibold text-foreground">Replace Checklist</DialogTitle>
 {total === 0 ? (
                <p className="text-sm text-muted-foreground">Are you sure you want to replace this checklist? This action cannot be undone.</p>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Answers, explanations and references will carry forward for matching questions only.
                  </p>
                  <div className="space-y-1 pt-1 text-sm font-medium text-foreground">
                    {carried > 0 && <p>{answers(carried)} will carry forward</p>}
                    {carried > 0 && notCarried > 0 && <p>{answers(notCarried)} will not carry forward</p>}
                    {carried === 0 && <p>{total === 1 ? 'Your answer will not carry forward.' : `None of your ${total} answers will carry forward.`}</p>}
                  </div>
                  <p className="pt-1 text-sm text-muted-foreground">This action cannot be undone.</p>
                </>
              )}
 </DialogHeader>
 <DialogFooter className="flex flex-row gap-3 w-full sm:justify-center pt-2">
 <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1 h-10">Cancel</Button>
 <Button onClick={() => { onConfirm(); onOpenChange(false); }} className="flex-1 h-10">Confirm</Button>
 </DialogFooter>
 </div>
 </DialogContent>
 </Dialog>
 );
}
