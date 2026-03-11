import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

interface DeviceRegistrationEmailProps {
  deviceName: string;
  otp: string;
}

export const DeviceRegistrationEmail = ({
  deviceName,
  otp,
}: DeviceRegistrationEmailProps) => (
  <Html>
    <Head />
    <Preview>Device Registration Code</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Register your device</Heading>
        <Text style={text}>
          You are adding <strong>{deviceName}</strong> to your Extru account.
          Enter the following code on your device to complete the secure setup:
        </Text>
        <Section style={codeContainer}>
          <Text style={codeText}>{otp}</Text>
        </Section>
        <Text style={footer}>
          This code will expire in 10 minutes. If you did not request this,
          please ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
);

const main = {
  backgroundColor: "#f8fafc",
  fontFamily:
    'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
};

const container = {
  margin: "0 auto",
  padding: "50px 20px",
  backgroundColor: "#ffffff",
  borderRadius: "16px",
  maxWidth: "520px",
  border: "1px solid #f1f5f9",
};

const h1 = {
  color: "#0f172a",
  fontSize: "26px",
  fontWeight: "bold",
  textAlign: "center" as const,
  margin: "0 0 20px",
  letterSpacing: "-0.01em",
};

const text = {
  color: "#475569",
  fontSize: "15px",
  lineHeight: "26px",
  textAlign: "center" as const,
  margin: "0 0 32px",
};

const codeContainer = {
  background: "#0f172a",
  borderRadius: "16px",
  margin: "0 auto 32px",
  width: "280px",
  padding: "24px",
  textAlign: "center" as const,
  boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
};

const codeText = {
  color: "#a3e635",
  fontSize: "42px",
  fontWeight: "bold",
  letterSpacing: "8px",
  margin: "0",
  textShadow: "0 0 10px rgba(163, 230, 53, 0.3)",
};

const footer = {
  color: "#94a3b8",
  fontSize: "12px",
  lineHeight: "22px",
  marginTop: "0",
  textAlign: "center" as const,
};
