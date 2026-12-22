import { Badge, Box, Container, Heading, Stack, Text } from "@chakra-ui/react";
import { useQuery } from "@apollo/client/react";
import { APP_NAME } from "@fullfill/shared";
import { HELLO } from "../queries";

const databaseLabel: Record<string, string> = {
  connected: "connected",
  connecting: "connecting",
  disconnected: "disconnected",
  not_configured: "not set up yet",
};

export function Home() {
  const { data, loading, error } = useQuery(HELLO);

  return (
    <Container maxW="2xl" py="16">
      <Stack gap="6">
        <Heading as="h1" size="4xl" color="teal.700">
          {APP_NAME}
        </Heading>
        <Text fontSize="lg">
          A baby shower gift registry. This is the rebuild's skeleton: the pieces are connected, and the
          registry itself arrives in the next phases.
        </Text>
        <Box borderWidth="1px" borderRadius="lg" p="5" bg="white" aria-live="polite">
          <Heading as="h2" size="md" mb="3">
            System check
          </Heading>
          {loading && <Text>Contacting the API…</Text>}
          {error && <Text color="red.600">The API isn't responding: {error.message}</Text>}
          {data && (
            <Stack gap="2">
              <Text>{data.hello}</Text>
              <Text>
                API{" "}
                <Badge colorPalette={data.health.ok ? "green" : "red"}>{data.health.ok ? "healthy" : "unhealthy"}</Badge>{" "}
                version {data.health.version}
              </Text>
              <Text>
                Database <Badge>{databaseLabel[data.health.database] ?? data.health.database}</Badge>
              </Text>
            </Stack>
          )}
        </Box>
      </Stack>
    </Container>
  );
}
