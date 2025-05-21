import { useState } from "react";
import { useStages } from "@/contexts/StageContext";
import { Stage, InsertStage } from "@shared/schema";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { DragDropContext, Droppable, Draggable } from "react-beautiful-dnd";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useAccount } from "@/contexts/AccountContext";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Edit, Trash, MoveVertical, ArrowLeft, Plus } from "lucide-react";

// Define schema for stage form
const stageFormSchema = z.object({
  name: z.string().min(1, { message: "Stage name is required" }),
  description: z.string().optional(),
  color: z.string().min(4, { message: "Color must be a valid hex code" }).default("#4285F4"),
  order: z.number().optional(),
});

// Component to manage stages
export default function StagesManager() {
  const { stages, isLoading, createStage, updateStage, deleteStage, reorderStages } = useStages();
  const { accountId } = useAccount();
  const [openDialog, setOpenDialog] = useState(false);
  const [editingStage, setEditingStage] = useState<Stage | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [stageToDelete, setStageToDelete] = useState<number | null>(null);
  const { toast } = useToast();

  // Form for adding/editing stages
  const form = useForm<z.infer<typeof stageFormSchema>>({
    resolver: zodResolver(stageFormSchema),
    defaultValues: {
      name: "",
      description: "",
      color: "#4285F4",
    },
  });

  // Handle opening the dialog for adding a new stage
  const handleAddStage = () => {
    form.reset({
      name: "",
      description: "",
      color: "#4285F4",
    });
    setEditingStage(null);
    setOpenDialog(true);
  };

  // Handle opening the dialog for editing a stage
  const handleEditStage = (stage: Stage) => {
    form.reset({
      name: stage.name,
      description: stage.description || "",
      color: stage.color,
      order: stage.order,
    });
    setEditingStage(stage);
    setOpenDialog(true);
  };

  // Handle form submission
  const onSubmit = async (data: z.infer<typeof stageFormSchema>) => {
    try {
      if (editingStage) {
        // Update existing stage
        await updateStage(editingStage.id, data);
        toast({
          title: "Stage Updated",
          description: "The stage has been updated successfully.",
        });
      } else {
        // Create new stage - calculate order as the last position
        const newStageData = {
          ...data,
          order: stages.length > 0 ? Math.max(...stages.map(s => s.order)) + 1 : 1
        };
        await createStage(newStageData as InsertStage);
        toast({
          title: "Stage Created",
          description: "The new stage has been created successfully.",
        });
      }
      setOpenDialog(false);
    } catch (error) {
      console.error("Error saving stage:", error);
      toast({
        title: "Error",
        description: "There was an error saving the stage. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Handle stage deletion
  const handleDeleteStage = async () => {
    if (stageToDelete !== null) {
      try {
        await deleteStage(stageToDelete);
        setDeleteConfirmOpen(false);
        setStageToDelete(null);
      } catch (error) {
        console.error("Error deleting stage:", error);
      }
    }
  };

  // Handle drag and drop reordering
  const handleDragEnd = async (result: any) => {
    if (!result.destination) return;

    const sourceIndex = result.source.index;
    const destinationIndex = result.destination.index;

    if (sourceIndex === destinationIndex) return;

    const reorderedStages = [...stages];
    const [removed] = reorderedStages.splice(sourceIndex, 1);
    reorderedStages.splice(destinationIndex, 0, removed);

    try {
      await reorderStages(reorderedStages.map(stage => stage.id));
      toast({
        title: "Stages Reordered",
        description: "The stages have been reordered successfully.",
      });
    } catch (error) {
      console.error("Error reordering stages:", error);
      toast({
        title: "Error",
        description: "There was an error reordering the stages. Please try again.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center space-x-2">
          <Link href={`/${accountId}/kanban`}>
            <Button variant="outline" size="sm" className="flex items-center gap-1">
              <ArrowLeft className="h-4 w-4" />
              Back to Kanban
            </Button>
          </Link>
          <h1 className="text-2xl font-bold">Manage Kanban Stages</h1>
        </div>
        <Button onClick={handleAddStage} className="flex items-center gap-1">
          <Plus className="h-4 w-4" />
          Add Stage
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Kanban Stages</CardTitle>
          <CardDescription>
            Manage the stages of your Kanban board. Drag and drop to reorder.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DragDropContext onDragEnd={handleDragEnd}>
            <Droppable droppableId="stages">
              {(provided) => (
                <div
                  {...provided.droppableProps}
                  ref={provided.innerRef}
                  className="space-y-2"
                >
                  <Table>
                    <TableCaption>List of stages in your Kanban board</TableCaption>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12"></TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Color</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {stages.map((stage, index) => (
                        <Draggable
                          key={stage.id}
                          draggableId={String(stage.id)}
                          index={index}
                        >
                          {(provided) => (
                            <TableRow
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className="group"
                            >
                              <TableCell>
                                <div
                                  {...provided.dragHandleProps}
                                  className="cursor-move text-gray-400 hover:text-gray-600"
                                >
                                  <MoveVertical className="h-5 w-5" />
                                </div>
                              </TableCell>
                              <TableCell className="font-medium">
                                <div className="flex items-center space-x-2">
                                  <div
                                    className="w-4 h-4 rounded-full"
                                    style={{ backgroundColor: stage.color }}
                                  ></div>
                                  <span>{stage.name}</span>
                                </div>
                              </TableCell>
                              <TableCell>{stage.description}</TableCell>
                              <TableCell>
                                <div className="flex items-center space-x-2">
                                  <div
                                    className="w-6 h-6 rounded border border-gray-200"
                                    style={{ backgroundColor: stage.color }}
                                  ></div>
                                  <span className="text-xs">{stage.color}</span>
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex justify-end space-x-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleEditStage(stage)}
                                  >
                                    <Edit className="h-4 w-4" />
                                    <span className="sr-only">Edit</span>
                                  </Button>
                                  <AlertDialog
                                    open={deleteConfirmOpen && stageToDelete === stage.id}
                                    onOpenChange={(open) => {
                                      setDeleteConfirmOpen(open);
                                      if (!open) setStageToDelete(null);
                                    }}
                                  >
                                    <AlertDialogTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setStageToDelete(stage.id)}
                                      >
                                        <Trash className="h-4 w-4 text-red-500" />
                                        <span className="sr-only">Delete</span>
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>Delete Stage?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                          This will permanently delete the stage "{stage.name}".
                                          This action cannot be undone. Make sure there are no leads
                                          in this stage before deleting.
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                        <AlertDialogAction
                                          onClick={handleDeleteStage}
                                          className="bg-red-600 text-white hover:bg-red-700"
                                        >
                                          Delete
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </TableBody>
                  </Table>
                </div>
              )}
            </Droppable>
          </DragDropContext>
        </CardContent>
      </Card>

      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingStage ? "Edit Stage" : "Add New Stage"}
            </DialogTitle>
            <DialogDescription>
              {editingStage
                ? "Update the details of the existing stage."
                : "Create a new stage for your Kanban board."}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Stage name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Description" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="color"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Color</FormLabel>
                    <div className="flex items-center space-x-2">
                      <input
                        type="color"
                        value={field.value}
                        onChange={(e) => field.onChange(e.target.value)}
                        className="h-10 w-10"
                      />
                      <FormControl>
                        <Input
                          placeholder="#4285F4"
                          {...field}
                          onChange={(e) => field.onChange(e.target.value)}
                        />
                      </FormControl>
                    </div>
                    <FormDescription>
                      Choose a color for this stage.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="mt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpenDialog(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  {editingStage ? "Update Stage" : "Add Stage"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}