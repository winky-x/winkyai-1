
import { File } from "lucide-react";

type FilePreviewProps = {
    file: {
        data: string;
        type: string;
        name: string;
    }
}

export function FilePreview({ file }: FilePreviewProps) {
    const fileType = file.name.split('.').pop()?.toUpperCase() || 'FILE';
    const fileSize = (atob(file.data.split(',')[1]).length / 1024).toFixed(2);
    const truncatedName = file.name.length > 20 ? `${file.name.substring(0, 17)}...` : file.name;

    return (
        <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted">
                <File className="h-6 w-6 text-muted-foreground"/>
            </div>
            <div className="flex flex-col text-sm">
                <span className="font-medium">{truncatedName}</span>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{fileSize} KB</span>
                    <span>&bull;</span>
                    <span>{fileType}</span>
                </div>
            </div>
        </div>
    )
}
