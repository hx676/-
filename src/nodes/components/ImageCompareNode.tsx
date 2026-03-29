import { ImageCompareView } from '../../components/Common/ImageCompareView';

type ImageCompareNodeProps = {
  img1?: string | null;
  img2?: string | null;
};

export const ImageCompareNode = ({ img1, img2 }: ImageCompareNodeProps) => {
  return (
    <div className="w-full h-full pointer-events-auto">
      <ImageCompareView img1={img1 || undefined} img2={img2 || undefined} />
    </div>
  );
};
