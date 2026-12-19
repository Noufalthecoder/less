import { PitchTour } from "@/components/sim/PitchTour";

/** Public reader routes. The presenter tour control appears here only while a tour is running. */
export default function ShareLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      {children}
      <PitchTour showWhenInactive={false} />
    </>
  );
}
