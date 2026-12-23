import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';

interface ReplaceChecklistDialogProps {
 open: boolean;
 onOpenChange: (open: boolean) => void;
 onConfirm: () => void;
}

// Prod copy: Replace › "Unsaved progress" before the template picker opens.
export function ReplaceChecklistDialog({ open, onOpenChange, onConfirm }: ReplaceChecklistDialogProps) {
 return (
 <Dialog open={open} onOpenChange={onOpenChange}>
 <DialogContent className="sm:max-w-[400px] bg-white border shadow-xl rounded-2xl p-6">
 <div className="flex flex-col items-center text-center gap-4">
 <div className="w-14 h-14 rounded-full bg-amber-50 flex items-center justify-center">
 <AlertTriangle className="h-7 w-7 text-amber-500" />
 </div>
 <DialogHeader className="space-y-2 text-center sm:text-center">
 <DialogTitle className="text-lg font-semibold text-foreground">Unsaved progress</DialogTitle>
 <p className="text-sm text-muted-foreground">
 By replacing a template the progress made so far to this section must be lost. Do you want to continue?
 </p>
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
