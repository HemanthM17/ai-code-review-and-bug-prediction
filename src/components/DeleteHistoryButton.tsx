
import { useState } from "react";
import { Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from "@/components/ui/alert-dialog";

import {
  deleteHistoryRecord
} from "@/services/historyApi";

interface DeleteHistoryButtonProps {
  reviewId: number;
  onDeleted: (id: number) => void;
}

export function DeleteHistoryButton({
  reviewId,
  onDeleted
}: DeleteHistoryButtonProps) {

  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {

    if (isDeleting) return;

    setIsDeleting(true);

    try {

      await deleteHistoryRecord(reviewId);

      setOpen(false);

      toast.success(
        `Review #${reviewId} deleted successfully.`
      );

      onDeleted(reviewId);

    } catch (error) {

      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to delete the report."
      );

    } finally {

      setIsDeleting(false);

    }
  }

  return (

    <AlertDialog
      open={open}
      onOpenChange={value => {
        if (!isDeleting) {
          setOpen(value);
        }
      }}
    >

      <AlertDialogTrigger asChild>

        <Button
          variant="outline"
          size="sm"
          className="text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
        >

          <Trash2 className="h-4 w-4 mr-2" />

          Delete

        </Button>

      </AlertDialogTrigger>

      <AlertDialogContent>

        <AlertDialogHeader>

          <AlertDialogTitle>

            Delete Review #{reviewId}?

          </AlertDialogTitle>

          <AlertDialogDescription>

            This will permanently remove the saved
            analysis summary from your review history.

            This action cannot be undone.

            Previously downloaded PDF and JSON files
            will not be affected.

          </AlertDialogDescription>

        </AlertDialogHeader>

        <AlertDialogFooter>

          <AlertDialogCancel disabled={isDeleting}>

            Cancel

          </AlertDialogCancel>

          <AlertDialogAction
            disabled={isDeleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={event => {
              event.preventDefault();
              void handleDelete();
            }}
          >

            {isDeleting ? (

              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Deleting...
              </>

            ) : (

              <>
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Report
              </>

            )}

          </AlertDialogAction>

        </AlertDialogFooter>

      </AlertDialogContent>

    </AlertDialog>

  );
}
