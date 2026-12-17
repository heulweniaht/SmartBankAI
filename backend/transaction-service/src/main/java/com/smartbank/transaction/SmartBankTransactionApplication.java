package com.smartbank.transaction;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class SmartBankTransactionApplication {

    public static void main(String[] args) {
        SpringApplication.run(SmartBankTransactionApplication.class, args);
    }
}
