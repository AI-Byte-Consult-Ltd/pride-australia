import { useEffect, useState } from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Slider } from '@/components/ui/slider';
import { cropToSquare } from '@/lib/cropImage';

const MAX_ZOOM = 4;

interface AvatarCropDialogProps {
  /** The picture the member picked; the dialog is open while there is one */
  file: File | null;
  onCancel: () => void;
  onCropped: (file: File) => void;
  onError: () => void;
}

/** Lets the member choose which part of a picture becomes the round avatar */
const AvatarCropDialog = ({ file, onCancel, onCropped, onError }: AvatarCropDialogProps) => {
  const [url, setUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setArea(null);
    return () => {
      setUrl(null);
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const handleSave = async () => {
    if (!url || !area) return;
    setIsSaving(true);
    try {
      onCropped(await cropToSquare(url, area));
    } catch {
      onError();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={!!file} onOpenChange={(open) => { if (!open && !isSaving) onCancel(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Position your avatar</DialogTitle>
          <DialogDescription>Drag the picture and zoom to choose what goes in the circle.</DialogDescription>
        </DialogHeader>
        <div className="relative h-72 w-full overflow-hidden rounded-md bg-muted">
          {url && (
            <Cropper
              image={url}
              crop={crop}
              zoom={zoom}
              maxZoom={MAX_ZOOM}
              aspect={1}
              cropShape="round"
              showGrid={false}
              objectFit="contain"
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_, pixels) => setArea(pixels)}
              mediaProps={{ onError }}
            />
          )}
        </div>
        <Slider aria-label="Zoom" min={1} max={MAX_ZOOM} step={0.01} value={[zoom]} onValueChange={([value]) => setZoom(value)} />
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onCancel} disabled={isSaving}>Cancel</Button>
          <Button onClick={handleSave} disabled={!area || isSaving}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Save avatar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AvatarCropDialog;
