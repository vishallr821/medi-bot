-- Create Doctor table
CREATE TABLE IF NOT EXISTS public."Doctor" (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  specialty TEXT NOT NULL,
  "startTime" TEXT NOT NULL,
  "endTime" TEXT NOT NULL,
  available BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create Appointment table
CREATE TABLE IF NOT EXISTS public."Appointment" (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  "patientId" TEXT NOT NULL,
  "doctorId" UUID NOT NULL REFERENCES public."Doctor"(id),
  date DATE NOT NULL,
  time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Scheduled',
  type TEXT NOT NULL DEFAULT 'CONSULTATION',
  source TEXT NOT NULL DEFAULT 'AI_AGENT',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public."Doctor" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Appointment" ENABLE ROW LEVEL SECURITY;

-- Public policies
CREATE POLICY "Anyone can read doctors" ON public."Doctor" FOR SELECT USING (true);
CREATE POLICY "Anyone can create appointments" ON public."Appointment" FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can read appointments" ON public."Appointment" FOR SELECT USING (true);

-- Seed data for Doctors
INSERT INTO public."Doctor" (name, specialty, "startTime", "endTime", available) VALUES
('Dr. Sharma', 'General Medicine', '09:00', '18:00', true),
('Dr. Patel', 'Cardiology', '10:00', '16:00', true),
('Dr. Gupta', 'Orthopedics', '09:00', '13:00', true),
('Dr. Singh', 'Pediatrics', '09:00', '17:00', true);
