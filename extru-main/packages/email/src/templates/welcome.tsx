import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from "@react-email/components";

interface WelcomeEmailProps {
  userName: string;
}

export const WelcomeEmail = ({ userName }: WelcomeEmailProps) => (
  <Html>
    <Head />
    <Preview>Welcome to Extru!</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Welcome to Extru, {userName}!</Heading>
        <Text style={text}>
          Thank you for joining our platform. Your IoT devices are ready to be
          connected.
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
  padding: "60px 40px",
  backgroundColor: "#ffffff",
  borderRadius: "16px",
  maxWidth: "520px",
  border: "1px solid #f1f5f9",
  textAlign: "center" as const,
};

const h1 = {
  color: "#0f172a",
  fontSize: "26px",
  fontWeight: "bold",
  margin: "0 0 24px",
  letterSpacing: "-0.01em",
};

const text = {
  color: "#475569",
  fontSize: "16px",
  lineHeight: "26px",
  margin: "0",
};
