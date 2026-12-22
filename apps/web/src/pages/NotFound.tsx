import { Container, Heading, Link, Text } from "@chakra-ui/react";
import { Link as RouterLink } from "react-router";

export function NotFound() {
  return (
    <Container maxW="2xl" py="16">
      <Heading as="h1" size="2xl" mb="4">
        Page not found
      </Heading>
      <Text>
        <Link asChild color="teal.700">
          <RouterLink to="/">Go to the home page</RouterLink>
        </Link>
      </Text>
    </Container>
  );
}
