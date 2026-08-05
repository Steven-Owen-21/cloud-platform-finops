###############################################################################
# ALB Security Group
###############################################################################

resource "aws_security_group" "alb" {
  name        = "${var.project}-${var.environment}-alb-sg"
  description = "Security group for Application Load Balancer - allows HTTP/HTTPS from internet"
  vpc_id      = aws_vpc.main.id

  tags = merge(var.tags, {
    Name = "${var.project}-${var.environment}-alb-sg"
  })
}

resource "aws_vpc_security_group_ingress_rule" "alb_http" {
  security_group_id = aws_security_group.alb.id
  cidr_ipv4         = "0.0.0.0/0"
  from_port         = 80
  to_port           = 80
  ip_protocol       = "tcp"
  description       = "Allow HTTP traffic from the internet"

  tags = merge(var.tags, {
    Name = "${var.project}-${var.environment}-alb-http-ingress"
  })
}

resource "aws_vpc_security_group_ingress_rule" "alb_https" {
  security_group_id = aws_security_group.alb.id
  cidr_ipv4         = "0.0.0.0/0"
  from_port         = 443
  to_port           = 443
  ip_protocol       = "tcp"
  description       = "Allow HTTPS traffic from the internet"

  tags = merge(var.tags, {
    Name = "${var.project}-${var.environment}-alb-https-ingress"
  })
}

resource "aws_vpc_security_group_egress_rule" "alb_to_ecs" {
  security_group_id            = aws_security_group.alb.id
  referenced_security_group_id = aws_security_group.ecs.id
  ip_protocol                  = "-1"
  description                  = "Allow all outbound traffic to ECS tasks for health checks and forwarding"

  tags = merge(var.tags, {
    Name = "${var.project}-${var.environment}-alb-to-ecs-egress"
  })
}

###############################################################################
# ECS Security Group
###############################################################################

resource "aws_security_group" "ecs" {
  name        = "${var.project}-${var.environment}-ecs-sg"
  description = "Security group for ECS Fargate tasks - allows traffic from ALB only"
  vpc_id      = aws_vpc.main.id

  tags = merge(var.tags, {
    Name = "${var.project}-${var.environment}-ecs-sg"
  })
}

resource "aws_vpc_security_group_ingress_rule" "ecs_from_alb" {
  security_group_id            = aws_security_group.ecs.id
  referenced_security_group_id = aws_security_group.alb.id
  from_port                    = 3000
  to_port                      = 3000
  ip_protocol                  = "tcp"
  description                  = "Allow inbound traffic from ALB on application port"

  tags = merge(var.tags, {
    Name = "${var.project}-${var.environment}-ecs-from-alb-ingress"
  })
}

resource "aws_vpc_security_group_egress_rule" "ecs_to_internet" {
  security_group_id = aws_security_group.ecs.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
  description       = "Allow all outbound traffic via NAT for external access (DynamoDB, ECR, etc.)"

  tags = merge(var.tags, {
    Name = "${var.project}-${var.environment}-ecs-egress"
  })
}
