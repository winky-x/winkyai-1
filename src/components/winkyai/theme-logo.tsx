
import Image from "next/image";

export function ThemeLogo() {
  return (
    <>
      <Image
        src="/logo-black.png"
        alt="WinkyAI Logo"
        width={24}
        height={24}
        className="block dark:hidden"
      />
      <Image
        src="/logo.png"
        alt="WinkyAI Logo"
        width={24}
        height={24}
        className="hidden dark:block"
      />
    </>
  );
}
